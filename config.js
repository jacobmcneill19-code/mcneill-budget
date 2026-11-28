// Firebase web app settings for the mcneill-budget project.
// These values identify the project; they are not secret. Access is controlled by sign-in and firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyDY3yl-6DPxORoW34hB1R8hDwSLu-bbdu8",
  authDomain: "mcneill-budget.firebaseapp.com",
  projectId: "mcneill-budget",
  storageBucket: "mcneill-budget.firebasestorage.app",
  messagingSenderId: "231259680527",
  appId: "1:231259680527:web:96a7574df30a55774e987a"
};

// Name of the shared budget document in Firestore (households/<HOUSEHOLD_ID>).
export const HOUSEHOLD_ID = "mcneill";

// Push notifications (public key – safe to publish) and the test endpoint.
export const VAPID_KEY = "BDdJY6zdUhBQWUwdqLs2kQ9fz9idOFXYE-20gZwVsVdQQsgfnHNqc_JbsjfZfftb6RMFt4C38FFEux7gjyYEkOc";
export const NOTIFY_TEST_URL = "https://australia-southeast1-mcneill-budget.cloudfunctions.net/notifytest";
