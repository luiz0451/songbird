import assert from 'node:assert/strict';
import {test} from 'node:test';
import {describe} from './resource_views.ts';
import {themeFor} from './theme.ts';

test('a subnet shows its routes and the path that endpoints change', () => {
  const {body} = describe(
    {
      arn: 'arn:aws:ec2:us-east-1:000000000001:subnet/subnet-1',
      kind: 'subnet',
      name: 'private',
      cidr: '10.0.2.0/24',
      zone: 'us-east-1a',
      routes: [{destination: '0.0.0.0/0', target: 'NAT gateway'}],
      paths: [
        {to: 'S3', via: 'gateway endpoint'},
        {to: 'internet', via: 'NAT gateway'},
      ],
      links: [],
    },
    themeFor('dark', 'ascii').symbols,
  );
  assert.deepEqual(
    body.map(row => row.map(({text}) => text).join('')),
    [
      '10.0.2.0/24 us-east-1a',
      '0.0.0.0/0 to NAT gateway',
      'S3 via gateway endpoint',
      'internet via NAT gateway',
    ],
  );
});
