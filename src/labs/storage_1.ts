import {
  CreateVolumeCommand,
  DeleteVolumeCommand,
  DescribeSubnetsCommand,
  DescribeVolumesCommand,
} from '@aws-sdk/client-ec2';
import {
  CreateFileSystemCommand,
  CreateMountTargetCommand,
  DeleteFileSystemCommand,
  DeleteMountTargetCommand,
  DescribeFileSystemsCommand,
  DescribeLifecycleConfigurationCommand,
  DescribeMountTargetsCommand,
  type MountTargetDescription,
} from '@aws-sdk/client-efs';
import type {Aws} from '../floci/aws.ts';
import type {Check, Lab} from './lab.ts';

const UPLOADS = 'uploads';
const DATABASE = 'orders-db';
const ZONES = ['us-east-1a', 'us-east-1b'];

async function uploadsOf({efs}: Aws): Promise<string[]> {
  const {FileSystems = []} = await efs.send(new DescribeFileSystemsCommand({}));
  return FileSystems.filter(({Name}) => Name === UPLOADS).flatMap(
    ({FileSystemId}) => FileSystemId ?? [],
  );
}

async function mountTargets(
  {efs}: Aws,
  FileSystemId: string,
): Promise<MountTargetDescription[]> {
  const {MountTargets = []} = await efs.send(
    new DescribeMountTargetsCommand({FileSystemId}),
  );
  return MountTargets;
}

async function databaseVolumes({ec2}: Aws) {
  const {Volumes = []} = await ec2.send(
    new DescribeVolumesCommand({
      Filters: [{Name: 'tag:Name', Values: [DATABASE]}],
    }),
  );
  return Volumes;
}

function expectMountTarget(zone: string): Check {
  return {
    name: `The server in ${zone} reaches the uploads there`,
    async passes(aws) {
      const [id = ''] = await uploadsOf(aws);
      // Floci gives every mount target the first zone. The subnet is right.
      const {Subnets = []} = await aws.ec2.send(
        new DescribeSubnetsCommand({
          Filters: [{Name: 'availability-zone', Values: [zone]}],
        }),
      );
      const inZone = new Set(Subnets.map(({SubnetId}) => SubnetId));
      return (await mountTargets(aws, id)).some(({SubnetId}) =>
        inZone.has(SubnetId),
      );
    },
  };
}

export const STORAGE_1: Lab = {
  id: 'storage-1',
  domain: 'performing',
  title: 'The files that one server cannot see',
  brief: `Two web servers of the shop, one in **us-east-1a** and one in **us-east-1b**, share the files that customers upload. The files are in the **uploads** file system of Amazon EFS. It was only made ready for one of the zones.

The database runs on one instance, with a **gp2** volume of 100 GiB called **orders-db**. A gp2 volume of this size has a baseline of 300 IOPS, and the database needs a steady 6,000.

1. Each server must reach the uploads inside its own Availability Zone.
2. Files that nobody opens for 30 days must move to the Infrequent Access (IA) class.
3. The volume must give 6,000 IOPS at the lowest cost, with the same size and no new volume.

Press **t** to use the AWS CLI. The servers and the database do not exist here, and only the configuration of the storage is checked.`,
  startCommand:
    "aws efs describe-file-systems --query 'FileSystems[].[FileSystemId,Name]'",
  hint: `EFS is reached through a **mount target**, one for each Availability Zone:

\`aws efs describe-mount-targets --file-system-id ID\`

\`aws ec2 describe-subnets --query 'Subnets[].[SubnetId,AvailabilityZone]'\`

\`aws efs create-mount-target --file-system-id ID --subnet-id ID\`

\`aws efs put-lifecycle-configuration --file-system-id ID --lifecycle-policies TransitionToIA=AFTER_30_DAYS\`

A gp3 volume has its IOPS apart from its size:

\`aws ec2 modify-volume --volume-id ID --volume-type gp3 --iops 6000\``,
  lesson: `**Files shared by many servers** are a job for EFS. An EBS volume lives in one Availability Zone, and in general belongs to one instance.

**One disk with steady IOPS** is a job for EBS. With gp2, more IOPS means a larger disk: 2,000 GiB for 6,000. With gp3 you ask for the IOPS alone. Provisioned IOPS volumes (io2) are for what goes past gp3, or needs higher durability, and cost more.

On the exam, look first at **who** opens the storage and **how**: files by many Linux servers, a disk by one instance, or objects over HTTP.`,
  docUrl: 'https://docs.aws.amazon.com/efs/latest/ug/how-it-works.html',
  checks: [
    ...ZONES.map(expectMountTarget),
    {
      name: 'Unused uploads move to Infrequent Access',
      async passes(aws) {
        const [FileSystemId] = await uploadsOf(aws);
        const {LifecyclePolicies = []} = await aws.efs.send(
          new DescribeLifecycleConfigurationCommand({FileSystemId}),
        );
        return LifecyclePolicies.some(
          ({TransitionToIA}) => TransitionToIA === 'AFTER_30_DAYS',
        );
      },
    },
    {
      name: 'The database has 6,000 IOPS at the lowest cost',
      async passes(aws) {
        const volumes = await databaseVolumes(aws);
        return (
          volumes.length === 1 &&
          volumes.every(
            ({VolumeType, Iops, Size}) =>
              VolumeType === 'gp3' && Iops === 6000 && Size === 100,
          )
        );
      },
    },
  ],
  async setup(aws) {
    const {ec2, efs} = aws;
    for (const FileSystemId of await uploadsOf(aws)) {
      for (const {MountTargetId} of await mountTargets(aws, FileSystemId)) {
        await efs.send(new DeleteMountTargetCommand({MountTargetId}));
      }
      await efs.send(new DeleteFileSystemCommand({FileSystemId}));
    }
    for (const {VolumeId} of await databaseVolumes(aws)) {
      await ec2.send(new DeleteVolumeCommand({VolumeId}));
    }
    const {FileSystemId} = await efs.send(
      new CreateFileSystemCommand({Tags: [{Key: 'Name', Value: UPLOADS}]}),
    );
    const {Subnets = []} = await ec2.send(
      new DescribeSubnetsCommand({
        Filters: [
          {Name: 'default-for-az', Values: ['true']},
          {Name: 'availability-zone', Values: ZONES.slice(0, 1)},
        ],
      }),
    );
    // The defect: only the first zone.
    await efs.send(
      new CreateMountTargetCommand({
        FileSystemId,
        SubnetId: Subnets[0]?.SubnetId,
      }),
    );
    await ec2.send(
      new CreateVolumeCommand({
        AvailabilityZone: ZONES[0],
        Size: 100,
        VolumeType: 'gp2',
        TagSpecifications: [
          {
            ResourceType: 'volume',
            Tags: [{Key: 'Name', Value: DATABASE}],
          },
        ],
      }),
    );
  },
};
