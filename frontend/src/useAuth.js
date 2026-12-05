import { useEffect, useState } from "react";
import { currentUser, getToken, login, logout, signup } from "./api";

// Who is signed in.
//   status: "checking" (looking up a saved sign-in) | "signed_in" | "signed_out"
export function useAuth() {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(getToken() ? "checking" : "signed_out");

  useEffect(() => {
    if (!getToken()) return;
    currentUser()
      .then((u) => { setUser(u); setStatus("signed_in"); })
      .catch(() => { setUser(null); setStatus("signed_out"); });
  }, []);

  // api.js fires this when the server says the sign-in has expired
  useEffect(() => {
    const onSignedOut = () => { setUser(null); setStatus("signed_out"); };
    window.addEventListener("practice:signed-out", onSignedOut);
    return () => window.removeEventListener("practice:signed-out", onSignedOut);
  }, []);

  // createAccount = true for sign-up. Throws an Error with a readable message on failure.
  async function signIn(username, password, createAccount = false) {
    const u = createAccount ? await signup(username, password) : await login(username, password);
    setUser(u);
    setStatus("signed_in");
  }

  async function signOut() {
    await logout().catch(() => {});
    setUser(null);
    setStatus("signed_out");
  }

  return { user, status, signIn, signOut };
}
