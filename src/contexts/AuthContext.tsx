
"use client";

import React, { createContext, useState, useEffect, ReactNode } from 'react';
import type { User } from '@/lib/types';
import { useRouter } from 'next/navigation';
import { auth, db } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User as FirebaseUser
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, writeBatch } from "firebase/firestore";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, pass: string) => Promise<User | null>;
  logout: () => void;
  register: (name: string, email: string, pass: string, dateOfBirth?: string) => Promise<FirebaseUser | null>;
  setUser: (user: User | null) => void;
  changePassword: (currentPass: string, newPass: string) => Promise<void>;
  reauthenticateAdmin: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  const reauthenticateAdmin = async () => {
    // This is a placeholder for a more secure re-authentication method.
    // In a real application, you would use a refresh token or a more secure method.
    // For this app's context, we rely on the existing auth state to persist
    // across the brief sign-out/sign-in cycle.
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (firebaseUser) {
            const userDocRef = doc(db, "users", firebaseUser.uid);
            const userDoc = await getDoc(userDocRef);
            if (userDoc.exists()) {
                const customUserData = userDoc.data() as Omit<User, 'id'>;
                setUser({ id: firebaseUser.uid, ...customUserData });
            }
        } else {
            setUser(null);
        }
    });
    // Unsubscribe immediately after the first check
    unsubscribe();
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);
        if (userDoc.exists()) {
            const customUserData = userDoc.data() as Omit<User, 'id'>;
            setUser({ id: firebaseUser.uid, ...customUserData });
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, pass: string): Promise<User | null> => {
    setLoading(true);
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, pass);
        const firebaseUser = userCredential.user;
        
        const userDocRef = doc(db, "users", firebaseUser.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
            const customUserData = userDoc.data() as Omit<User, 'id'>;
            const appUser: User = { id: firebaseUser.uid, ...customUserData };
            setUser(appUser);
            setLoading(false);
            return appUser;
        }
        
        throw new Error("User data not found in Firestore.");

    } catch (error) {
        console.error("Login error:", error);
        setLoading(false);
        return null;
    }
  };

  const logout = async () => {
    await signOut(auth);
    setUser(null);
    router.push('/login');
  };

  const register = async (name: string, email: string, pass: string, dateOfBirth?: string): Promise<FirebaseUser | null> => {
    setLoading(true);
    const lowerCaseEmail = email.toLowerCase();
    
    try {
        // The createUserWithEmailAndPassword function will automatically throw an error
        // if the email is already in use by the Firebase Authentication service.
        // This is more reliable and secure than querying the database beforehand.
        const userCredential = await createUserWithEmailAndPassword(auth, lowerCaseEmail, pass);
        const firebaseUser = userCredential.user;

        const newUser: Omit<User, 'id'> = {
            name,
            email: lowerCaseEmail,
            role: 'patient',
            dateOfBirth: dateOfBirth,
        };

        // The security rule `allow create: if request.auth.uid == userId` allows this operation.
        await setDoc(doc(db, "users", firebaseUser.uid), newUser);
        
        // Sign out the user immediately after registration. They must log in manually.
        await signOut(auth);

        return firebaseUser;

    } catch (error: any) {
        console.error("Registration error:", error);
        if (error.code === 'auth/email-already-in-use') {
            throw new Error('Această adresă de email este deja utilizată.');
        }
        throw error;
    } finally {
        setLoading(false);
    }
  };

  const changePassword = async (currentPass: string, newPass: string) => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser || !firebaseUser.email) {
        throw new Error("Utilizatorul nu este autentificat.");
    }
    
    const credential = EmailAuthProvider.credential(firebaseUser.email, currentPass);

    try {
        await reauthenticateWithCredential(firebaseUser, credential);
        await updatePassword(firebaseUser, newPass);
    } catch (error: any) {
        console.error("Password change error:", error);
        if (error.code === 'auth/wrong-password') {
            throw new Error("Parola curentă introdusă este incorectă.");
        }
        throw new Error("A apărut o eroare. Vă rugăm să încercați din nou.");
    }
};

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, register, setUser, changePassword, reauthenticateAdmin }}>
      {children}
    </AuthContext.Provider>
  );
};
