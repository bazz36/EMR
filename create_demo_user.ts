import { authService } from "./server/auth";
import { storage } from "./server/storage";

async function createDemo() {
  try {
    const existingUser = await storage.getUserByEmail("demo@orthofit.com");
    if (existingUser) {
      console.log("Demo user already exists: demo@orthofit.com / password123");
      process.exit(0);
    }
    
    const user = await authService.createUser({
      email: "demo@orthofit.com",
      password: "password123",
      firstName: "Demo",
      lastName: "User",
    });
    
    await storage.updateUser(user.id, {
      subscriptionStatus: 'pro'
    });
    
    console.log("Created demo user: demo@orthofit.com / password123");
    process.exit(0);
  } catch (err) {
    console.error("Failed to create demo user:", err);
    process.exit(1);
  }
}

createDemo();
