import * as webPush from 'web-push';
const keys = await webPush.generateVAPIDKeys();
process.stdout.write(
  'VAPID_PUBLIC_KEY=' +
    keys.publicKey +
    '\nVAPID_PRIVATE_KEY=' +
    keys.privateKey +
    '\nVAPID_SUBJECT=mailto:YOUR_OPERATOR_EMAIL\n',
);
