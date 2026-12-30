// Regras da bombonière: as trocas são do casal, criadas uma vez e nunca alteradas.
// Rode com: npm run test:rules
import test, { before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";

let env;
const COUPLE = "casal1", CARTOLA = `couples/${COUPLE}/loja/chapeu_cartola`;
const troca = { em: "2026-12-29T20:00:00Z", preco: 80 };

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-sessao-loja",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});
after(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    await setDoc(doc(ctx.firestore(), `couples/${COUPLE}`), { uid1: "ana", name1: "Ana", uid2: "leo", name2: "Léo", inviteCode: "PIPOCA42" });
  });
});

const as = uid => env.authenticatedContext(uid).firestore();

test("either partner trades pipocas for an item, and both see it", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertSucceeds(getDoc(doc(as("leo"), CARTOLA)));
  await assertSucceeds(setDoc(doc(as("leo"), `couples/${COUPLE}/loja/rosto_oculos3d`), { ...troca, preco: 50 }));
});

test("a trade is never edited, but the couple can erase it along with the diary", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertFails(setDoc(doc(as("ana"), CARTOLA), { ...troca, preco: 0 }));
  await assertFails(setDoc(doc(as("leo"), CARTOLA), { ...troca, em: "2027-01-02T20:00:00Z" }));
  await assertSucceeds(deleteDoc(doc(as("ana"), CARTOLA)));
});

test("a phone that was offline may resend the very same trade", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertFails(setDoc(doc(as("estranho"), CARTOLA), troca));
});

test("the couple reads the whole list of trades, nobody else does", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertSucceeds(getDocs(collection(as("leo"), `couples/${COUPLE}/loja`)));
  await assertFails(getDocs(collection(as("estranho"), `couples/${COUPLE}/loja`)));
});

test("a trade has a known shape", async () => {
  const db = as("ana"), em = id => doc(db, `couples/${COUPLE}/loja/${id}`);
  await assertFails(setDoc(em("passe"), troca));
  await assertFails(setDoc(em("chapeu_Cartola!"), troca));
  await assertFails(setDoc(em("chapeu_cartola"), { ...troca, preco: "80" }));
  await assertFails(setDoc(em("chapeu_cartola"), { ...troca, preco: -80 }));
  await assertFails(setDoc(em("chapeu_cartola"), { ...troca, por: "Ana" }));
  await assertFails(setDoc(em("chapeu_cartola"), { preco: 80 }));
});

test("someone outside the couple cannot see or make trades", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), CARTOLA), troca));
  await assertFails(getDoc(doc(as("estranho"), CARTOLA)));
  await assertFails(setDoc(doc(as("estranho"), `couples/${COUPLE}/loja/tela_azul`), troca));
  await assertFails(deleteDoc(doc(as("estranho"), CARTOLA)));
});
