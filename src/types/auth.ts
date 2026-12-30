export interface AppAuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
}

export interface EmailAuthResult {
  user: AppAuthUser;
  needsConfirmation: boolean;
}
