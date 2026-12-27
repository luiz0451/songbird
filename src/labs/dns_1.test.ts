import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  ChangeResourceRecordSetsCommand,
  CreateHealthCheckCommand,
  ListHostedZonesCommand,
} from '@aws-sdk/client-route-53';
import {createAws} from '../floci/aws.ts';
import {DNS_1} from './dns_1.ts';
import {failures} from './testing.ts';

const [HEALTH, CACHE, RESERVE] = DNS_1.checks.map(({name}) => name);

test('passes with a health check and a short TTL, and setup breaks it again', async () => {
  const aws = createAws('100000000141');
  const {route53} = aws;
  await DNS_1.setup(aws);
  assert.deepEqual(await failures(DNS_1, aws), [HEALTH, CACHE]);

  const {HostedZones = []} = await route53.send(new ListHostedZonesCommand({}));
  const {HealthCheck} = await route53.send(
    new CreateHealthCheckCommand({
      CallerReference: 'one',
      HealthCheckConfig: {IPAddress: '203.0.113.10', Port: 443, Type: 'HTTPS'},
    }),
  );
  const upsert = (primary: string, secondary: string) =>
    route53.send(
      new ChangeResourceRecordSetsCommand({
        HostedZoneId: HostedZones[0]?.Id,
        ChangeBatch: {
          Changes: [
            {
              Action: 'UPSERT',
              ResourceRecordSet: {
                Name: 'www.shop.example',
                Type: 'A',
                SetIdentifier: 'primary',
                Failover: 'PRIMARY',
                TTL: 60,
                HealthCheckId: HealthCheck?.Id,
                ResourceRecords: [{Value: primary}],
              },
            },
            {
              Action: 'UPSERT',
              ResourceRecordSet: {
                Name: 'www.shop.example',
                Type: 'A',
                SetIdentifier: 'secondary',
                Failover: 'SECONDARY',
                TTL: 60,
                ResourceRecords: [{Value: secondary}],
              },
            },
          ],
        },
      }),
    );
  await upsert('203.0.113.10', '203.0.113.10');
  assert.deepEqual(await failures(DNS_1, aws), [RESERVE]);
  await upsert('203.0.113.10', '198.51.100.20');
  assert.deepEqual(await failures(DNS_1, aws), []);

  await DNS_1.setup(aws);
  assert.deepEqual(await failures(DNS_1, aws), [HEALTH, CACHE]);
});
