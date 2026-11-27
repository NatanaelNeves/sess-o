// Testa as regras reais (firestore.rules) no emulador do Firestore.
// Rode com: npm run test:rules
import test, { before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, setDoc, updateDoc, deleteField, FieldPath } from "firebase/firestore";

let env;
const COUPLE = "casal1";
const WATCHED = `couples/${COUPLE}/watched/filme1`;

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-sessao",
    firestore: { rules: readFileSync(new URL("../firestore.rules", import.meta.url), "utf8") },
  });
});
after(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    await setDoc(doc(db, `couples/${COUPLE}`), { uid1: "ana", name1: "Ana", uid2: "leo", name2: "Léo", inviteCode: "PIPOCA42" });
    await setDoc(doc(db, WATCHED), { title: "Duna", reviews: { "Léo": { rating: 4, text: "" } } });
    await setDoc(doc(db, `couples/${COUPLE}/watched/semNotas`), { title: "Oppenheimer" });
  });
});

const as = uid => env.authenticatedContext(uid).firestore();

// é exatamente a escrita de saveReview() no App.jsx
test("a member adds their own review next to the partner's", async () => {
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED), { "reviews.Ana": { rating: 5, text: "linda" } }));
});

test("a member adds the first review of a memory", async () => {
  await assertSucceeds(updateDoc(doc(as("ana"), `couples/${COUPLE}/watched/semNotas`), { "reviews.Ana": { rating: 3, text: "" } }));
});

test("a member edits their own existing review", async () => {
  await assertSucceeds(updateDoc(doc(as("leo"), WATCHED), { "reviews.Léo": { rating: 2, text: "mudei de ideia" } }));
});

// é a escrita de editWatched(): o formulário "Editar registro" regrava o documento inteiro
test("editing a memory saves other fields together with your own review", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), WATCHED), {
    title: "Duna", date: "2026-10-20",
    reviews: { "Léo": { rating: 4, text: "" }, "Ana": { rating: 5, text: "de novo" } },
  }));
});

test("editing a memory cannot change the partner's review", async () => {
  await assertFails(setDoc(doc(as("ana"), WATCHED), {
    title: "Duna", date: "2026-10-20",
    reviews: { "Léo": { rating: 1, text: "" }, "Ana": { rating: 5, text: "" } },
  }));
});

test("editing a memory cannot delete the partner's review", async () => {
  await assertFails(setDoc(doc(as("ana"), WATCHED), {
    title: "Duna", reviews: { "Ana": { rating: 5, text: "" } },
  }));
});

// é a escrita de addWatched(): registrar uma memória nova já com a própria nota
test("a new memory can carry your own review", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), `couples/${COUPLE}/watched/novo`), {
    title: "La La Land", reviews: { "Ana": { rating: 5, text: "" } },
  }));
});

test("a new memory cannot carry the partner's review", async () => {
  await assertFails(setDoc(doc(as("ana"), `couples/${COUPLE}/watched/novo`), {
    title: "La La Land", reviews: { "Léo": { rating: 5, text: "" } },
  }));
});

test("nobody can write the partner's review", async () => {
  await assertFails(updateDoc(doc(as("ana"), WATCHED), { "reviews.Léo": { rating: 1, text: "" } }));
});

test("someone outside the couple cannot review", async () => {
  await assertFails(updateDoc(doc(as("estranho"), WATCHED), { "reviews.Ana": { rating: 5, text: "" } }));
});

// ---- o formato atual: a crítica mora na chave da conta (o uid) ----

const comCasal = async casal => env.withSecurityRulesDisabled(async ctx => {
  await setDoc(doc(ctx.firestore(), `couples/${COUPLE}`), { inviteCode: "PIPOCA42", ...casal });
});
const comMemoria = async reviews => env.withSecurityRulesDisabled(async ctx => {
  await setDoc(doc(ctx.firestore(), WATCHED), { title: "Duna", reviews });
});

// é a escrita de saveReview(): a chave da conta, e a antiga (pelo nome) sai
test("a member saves their review under their own account key", async () => {
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED),
    new FieldPath("reviews", "ana"), { rating: 5, text: "" }, new FieldPath("reviews", "Ana"), deleteField()));
});

// é a migração: a crítica antiga pelo nome vai para a chave da conta numa escrita só
test("a member moves their old name-keyed review to their account key", async () => {
  await comMemoria({ Ana: { rating: 4, text: "boa" }, "Léo": { rating: 3, text: "" } });
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED),
    new FieldPath("reviews", "ana"), { rating: 4, text: "boa" }, new FieldPath("reviews", "Ana"), deleteField()));
});

test("nobody can write the partner's account key", async () => {
  await assertFails(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "leo"), { rating: 1, text: "" }));
});

test("nobody can delete the partner's old name-keyed review", async () => {
  await assertFails(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "Léo"), deleteField()));
});

test("nobody can delete the partner's account-keyed review", async () => {
  await comMemoria({ leo: { rating: 4, text: "" } });
  await assertFails(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "leo"), deleteField()));
});

// o golpe da auditoria: trocar o próprio nome pelo do parceiro e gravar no nome dele
test("renaming yourself to the partner's name does not let you write in that name", async () => {
  await comCasal({ uid1: "ana", name1: "Léo", uid2: "leo", name2: "Léo" });
  await assertFails(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "Léo"), { rating: 1, text: "" }));
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "ana"), { rating: 1, text: "" }));
});

test("a couple with the same name can both save, each under their own account", async () => {
  await comCasal({ uid1: "ana", name1: "Ana", uid2: "leo", name2: "Ana" });
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "ana"), { rating: 5, text: "" }));
  await assertSucceeds(updateDoc(doc(as("leo"), WATCHED), new FieldPath("reviews", "leo"), { rating: 2, text: "" }));
});

test("names with a dot no longer matter: the key is the account", async () => {
  await comCasal({ uid1: "ana", name1: "Dr. Ana", uid2: "leo", name2: "Léo" });
  await assertSucceeds(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "ana"), { rating: 4, text: "" }));
});

// é a escrita de addWatched()
test("a new memory carries your review under your account key", async () => {
  await assertSucceeds(setDoc(doc(as("ana"), `couples/${COUPLE}/watched/novo2`), {
    title: "Aftersun", reviews: { ana: { rating: 5, text: "" } },
  }));
});

test("a new memory cannot carry the partner's account-keyed review", async () => {
  await assertFails(setDoc(doc(as("ana"), `couples/${COUPLE}/watched/novo2`), {
    title: "Aftersun", reviews: { leo: { rating: 5, text: "" } },
  }));
});

// é a escrita de editWatched(): a nota do outro volta exatamente como estava
test("editing a memory keeps the partner's account-keyed review untouched", async () => {
  await comMemoria({ leo: { rating: 4, text: "" } });
  await assertSucceeds(setDoc(doc(as("ana"), WATCHED), {
    title: "Duna", date: "2026-10-20", reviews: { leo: { rating: 4, text: "" }, ana: { rating: 5, text: "" } },
  }));
  await assertFails(setDoc(doc(as("ana"), WATCHED), {
    title: "Duna", reviews: { leo: { rating: 1, text: "" }, ana: { rating: 5, text: "" } },
  }));
});

test("an old name key that belongs to nobody anymore cannot be rewritten", async () => {
  await comMemoria({ "Leozinho": { rating: 4, text: "" } });
  await assertFails(updateDoc(doc(as("ana"), WATCHED), new FieldPath("reviews", "Leozinho"), { rating: 1, text: "" }));
});
