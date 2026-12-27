import {
  ChangeResourceRecordSetsCommand,
  CreateHostedZoneCommand,
  DeleteHealthCheckCommand,
  ListHealthChecksCommand,
  ListHostedZonesByNameCommand,
  ListResourceRecordSetsCommand,
  type ResourceRecordSet,
} from '@aws-sdk/client-route-53';
import {randomUUID} from 'node:crypto';
import type {Aws} from '../floci/aws.ts';
import type {Lab} from './lab.ts';

const ZONE = 'shop.example.';
const NAME = `www.${ZONE}`;
const MAIN = '203.0.113.10';
const RESERVE = '198.51.100.20';

async function zoneId({route53}: Aws): Promise<string | undefined> {
  const {HostedZones = []} = await route53.send(
    new ListHostedZonesByNameCommand({DNSName: ZONE}),
  );
  return HostedZones.find(({Name}) => Name === ZONE)?.Id;
}

async function siteRecords(aws: Aws): Promise<ResourceRecordSet[]> {
  const {ResourceRecordSets = []} = await aws.route53.send(
    new ListResourceRecordSetsCommand({HostedZoneId: await zoneId(aws)}),
  );
  return ResourceRecordSets.filter(
    ({Name, Type}) => Name === NAME && Type === 'A',
  );
}

function pointsTo({ResourceRecords = []}: ResourceRecordSet, address: string) {
  return ResourceRecords.some(({Value}) => Value === address);
}

function failoverRecord(
  Failover: 'PRIMARY' | 'SECONDARY',
  address: string,
): ResourceRecordSet {
  return {
    Name: NAME,
    Type: 'A',
    SetIdentifier: Failover.toLowerCase(),
    Failover,
    // The defect: one hour in every cache, and no health check.
    TTL: 3600,
    ResourceRecords: [{Value: address}],
  };
}

export const DNS_1: Lab = {
  id: 'dns-1',
  domain: 'resilient',
  title: 'The reserve site that nobody reaches',
  brief: `The shop runs in one Region. A small static site waits in another one, for when the shop is down. Amazon Route 53 has two failover records for **www.shop.example**:

| Record | Address |
|---|---|
| Primary | \`${MAIN}\` |
| Secondary | \`${RESERVE}\` |

Yesterday the shop stopped for two hours, and nobody was sent to the reserve site.

1. Route 53 must know when the primary is down.
2. A customer must stop using the old address about one minute after that.
3. The reserve site stays as the secondary.

Press **t** to use the AWS CLI. The addresses do not exist, and only the configuration is checked.`,
  startCommand: `aws route53 list-hosted-zones --query 'HostedZones[].[Id,Name]'`,
  hint: `Create a health check of the primary:

\`aws route53 create-health-check --caller-reference one --health-check-config IPAddress=${MAIN},Port=443,Type=HTTPS,ResourcePath=/\`

Look at the records, and then replace each one with \`UPSERT\`:

\`aws route53 list-resource-record-sets --hosted-zone-id ID\`

\`aws route53 change-resource-record-sets --hosted-zone-id ID --change-batch 'JSON'\`

\`{"Changes": [{"Action": "UPSERT", "ResourceRecordSet": {"Name": "www.shop.example", "Type": "A", "SetIdentifier": "primary", "Failover": "PRIMARY", "TTL": 60, "HealthCheckId": "ID", "ResourceRecords": [{"Value": "${MAIN}"}]}}]}\``,
  lesson: `Without a health check, Route 53 has no way to know that the primary is down, and keeps answering with it.

The **TTL** is how long others keep the answer. With one hour, the change would reach some customers one hour later. An alias record to a load balancer needs neither: it can evaluate the health of the target.

Other routing policies answer other questions: **latency** for the fastest Region, **geolocation** for where the user is, **weighted** to send a part of the traffic, and **multivalue answer** for several healthy addresses.

When DNS caches are not acceptable, or the addresses must never change, the exam looks for AWS Global Accelerator.`,
  docUrl:
    'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-configuring.html',
  checks: [
    {
      name: 'Route 53 checks the health of the primary',
      async passes(aws) {
        const {HealthChecks = []} = await aws.route53.send(
          new ListHealthChecksCommand({}),
        );
        const ids = new Set(
          HealthChecks.filter(
            ({HealthCheckConfig}) => HealthCheckConfig?.IPAddress === MAIN,
          ).map(({Id}) => Id),
        );
        return (await siteRecords(aws)).some(
          record =>
            record.Failover === 'PRIMARY' &&
            pointsTo(record, MAIN) &&
            ids.has(record.HealthCheckId),
        );
      },
    },
    {
      name: 'Customers follow the change in about a minute',
      async passes(aws) {
        const records = await siteRecords(aws);
        return records.length > 0 && records.every(({TTL = 0}) => TTL <= 60);
      },
    },
    {
      name: 'The reserve site is the secondary',
      passes: async aws =>
        (await siteRecords(aws)).some(
          record =>
            record.Failover === 'SECONDARY' && pointsTo(record, RESERVE),
        ),
    },
  ],
  async setup(aws) {
    const {route53} = aws;
    const HostedZoneId =
      (await zoneId(aws)) ??
      (
        await route53.send(
          new CreateHostedZoneCommand({
            Name: ZONE,
            CallerReference: randomUUID(),
          }),
        )
      ).HostedZone?.Id;
    const old = await siteRecords(aws);
    await route53.send(
      new ChangeResourceRecordSetsCommand({
        HostedZoneId,
        ChangeBatch: {
          Changes: [
            ...old.map(ResourceRecordSet => ({
              Action: 'DELETE' as const,
              ResourceRecordSet,
            })),
            ...[
              failoverRecord('PRIMARY', MAIN),
              failoverRecord('SECONDARY', RESERVE),
            ].map(ResourceRecordSet => ({
              Action: 'CREATE' as const,
              ResourceRecordSet,
            })),
          ],
        },
      }),
    );
    const {HealthChecks = []} = await route53.send(
      new ListHealthChecksCommand({}),
    );
    for (const {Id: HealthCheckId} of HealthChecks) {
      await route53.send(new DeleteHealthCheckCommand({HealthCheckId}));
    }
  },
};
