// Os humores que o app usa e o Claqui sabe fazer ao vivo (todos os de lumiMood.js).
// Fica fora do módulo 3D para as telas poderem perguntar sem baixar 1 MB.
const HUMORES = new Set(["happy", "veryHappy", "thinking", "curious", "excited", "loving", "proud", "sleepy", "yawning", "waiting", "shy", "laughing",
  "winking", "popcorn", "celebrating", "pointing", "surprised", "angry", "sulking", "drowsy", "waving", "sympathetic", "sentado", "sad", "error", "confuso", "empty"]);
export const temExpressao = humor => HUMORES.has(humor);
