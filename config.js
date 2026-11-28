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
