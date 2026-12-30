// Grava dossies/dados.json, o arquivo criptografado que a tela de dossiês lê.
//   node ferramentas/cifra-dossies.mjs dossies.json
// O repositório é público: nem o arquivo de entrada nem a senha (~/.dossies-suporte/senha.txt) devem ser enviados para cá.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { webcrypto as wc, randomInt } from "node:crypto";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SAIDA = join(dirname(fileURLToPath(import.meta.url)), "..", "dossies", "dados.json");
const SENHA = process.env.DOSSIES_SENHA_ARQUIVO || join(homedir(), ".dossies-suporte", "senha.txt");
const ITER = 600000;
const b64 = b => Buffer.from(b).toString("base64");

if (!process.argv[2]) { console.error("uso: cifra-dossies.mjs dossies.json"); process.exit(1); }
const claro = JSON.stringify(JSON.parse(readFileSync(process.argv[2], "utf8")));
if (!existsSync(SENHA)) {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  mkdirSync(dirname(SENHA), { recursive: true });
  writeFileSync(SENHA, Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => letras[randomInt(letras.length)]).join("")).join("-") + "\n");
  console.log("Senha nova criada em " + SENHA);
}
const [sal, iv] = [wc.getRandomValues(new Uint8Array(16)), wc.getRandomValues(new Uint8Array(12))];
const base = await wc.subtle.importKey("raw", new TextEncoder().encode(readFileSync(SENHA, "utf8").trim()), "PBKDF2", false, ["deriveKey"]);
const chave = await wc.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: ITER }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
const dados = await wc.subtle.encrypt({ name: "AES-GCM", iv }, chave, new TextEncoder().encode(claro));
writeFileSync(SAIDA, JSON.stringify({ v: 1, iter: ITER, sal: b64(sal), iv: b64(iv), dados: b64(dados) }) + "\n");
console.log("Gravado: " + SAIDA);
