import { storage } from './server/storage';

async function main() {
  const user = await storage.getUserByEmail('hosaamgawad@icloud.com');
  if (user) {
    await storage.updateUser(user.id, { subscriptionStatus: 'pro' });
    console.log('Successfully updated subscription status for hosaamgawad@icloud.com');
  } else {
    console.log('Could not find user with email hosaamgawad@icloud.com');
  }
}

main();
