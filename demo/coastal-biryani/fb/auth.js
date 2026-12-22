// Demo sign-in: everyone is signed in as the demo cashier. Nothing leaves the browser.
const user={uid:"demo",email:"demo@coastalbiryani.ph"};
export const getAuth=()=>({currentUser:user});
export function onAuthStateChanged(a,cb){setTimeout(()=>cb(user),0);return()=>{}}
export async function signInWithEmailAndPassword(){return {user}}
export async function signOut(){}
