// Atualiza csat/dados.json, o arquivo criptografado que a tela de CSAT lê.
//   node ferramentas/atualiza-csat.mjs --status
//   node ferramentas/atualiza-csat.mjs respostas.json --de AAAA-MM-DD --ate AAAA-MM-DD --total N
// respostas.json: lista com os itens de "respostas" de listar_respostas_csat (Eduq Conversas).
// As avaliações do período informado são trocadas pelas do arquivo; as de fora dele são mantidas.
// O repositório é público: a senha fica só em ~/.csat-suporte/senha.txt e nunca deve ser enviada para cá.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { webcrypto as wc, randomInt } from "node:crypto";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const SAIDA = join(dirname(fileURLToPath(import.meta.url)), "..", "csat", "dados.json");
const SENHA = join(homedir(), ".csat-suporte", "senha.txt");
const ITER = 600000;
// Contatos (id no Conversas) que são da própria equipe: as avaliações deles ficam fora do CSAT.
const INTERNOS = new Set([139523, 140061, 140062, 140064]);
const LINK = "https://conversas.eduq.tec.br/app/accounts/3/conversations/";
const b64 = b => Buffer.from(b).toString("base64");
const args = process.argv.slice(2);
const opcao = n => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
const sai = m => { console.error("ERRO: " + m); process.exit(1); };

function senha() {
  if (existsSync(SENHA)) return readFileSync(SENHA, "utf8").trim();
  // Sem a senha não dá para ler o que já foi publicado, então só cria uma quando ainda não há dados.
  if (existsSync(SAIDA)) sai(`${SENHA} não existe, mas já há dados publicados. Recupere a senha antes de continuar.`);
  const letras = "abcdefghjkmnpqrstuvwxyz23456789";
  const nova = Array.from({ length: 5 }, () => Array.from({ length: 5 }, () => letras[randomInt(letras.length)]).join("")).join("-");
  mkdirSync(dirname(SENHA), { recursive: true });
  writeFileSync(SENHA, nova + "\n");
  console.log("Senha nova criada em " + SENHA);
  return nova;
}

async function chave(texto, sal, iter, uso) {
  const base = await wc.subtle.importKey("raw", new TextEncoder().encode(texto), "PBKDF2", false, ["deriveKey"]);
  return wc.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, [uso]);
}

async function le() {
  if (!existsSync(SAIDA)) return { em: "", avaliacoes: [] };
  const p = JSON.parse(readFileSync(SAIDA, "utf8"));
  const [sal, iv, dados] = [p.sal, p.iv, p.dados].map(x => Buffer.from(x, "base64"));
  const claro = await wc.subtle.decrypt({ name: "AES-GCM", iv }, await chave(senha(), sal, p.iter, "decrypt"), dados);
  return JSON.parse(new TextDecoder().decode(claro));
}

const atual = await le();
const dias = atual.avaliacoes.map(a => a.dia).sort();
if (args.includes("--status")) {
  console.log(JSON.stringify({ avaliacoes: dias.length, primeiro_dia: dias[0] ?? null, ultimo_dia: dias.at(-1) ?? null, atualizado_em: atual.em || null }));
  process.exit(0);
}

const [de, ate, total] = [opcao("--de"), opcao("--ate"), Number(opcao("--total"))];
const ehDia = d => /^\d{4}-\d{2}-\d{2}$/.test(d ?? "");
if (!args[0] || !ehDia(de) || !ehDia(ate) || de > ate || !Number.isInteger(total)) sai("uso: atualiza-csat.mjs respostas.json --de AAAA-MM-DD --ate AAAA-MM-DD --total N");

const novas = new Map();
for (const r of JSON.parse(readFileSync(args[0], "utf8"))) {
  if (!Number.isInteger(r.contato?.id)) sai(`falta contato.id na resposta ${r.id}. Copie contato como veio do conector, {id, nome}: o id serve para ignorar os contatos da equipe.`);
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}).*-03:00$/.exec(r.respondida_em ?? "");
  if (!m || !Number.isInteger(r.id) || !Number.isInteger(r.conversa_id) || !(r.nota >= 1 && r.nota <= 5)) sai("resposta inválida: " + JSON.stringify(r));
  if (m[1] < de || m[1] > ate) sai(`resposta ${r.id} é de ${m[1]}, fora do período informado`);
  novas.set(r.id, {
    id: r.id, conversa: String(r.conversa_id), operador: (r.operador?.nome ?? "").trim() || "Sem operador", nota: r.nota, contatoId: r.contato.id,
    contato: (r.contato?.nome ?? "").trim(), dia: m[1], hora: m[2], link: LINK + r.conversa_id,
  });
}
if (novas.size !== total) sai(`o Conversas informou ${total} respostas, mas o arquivo tem ${novas.size}. Nada foi gravado.`);
let internas = 0;
for (const [id, a] of novas) { if (INTERNOS.has(a.contatoId)) { novas.delete(id); internas++; } else delete a.contatoId; }

const avaliacoes = [...atual.avaliacoes.filter(a => a.dia < de || a.dia > ate), ...novas.values()]
  .sort((a, b) => (b.dia + b.hora).localeCompare(a.dia + a.hora) || b.id - a.id);
const [sal, iv] = [wc.getRandomValues(new Uint8Array(16)), wc.getRandomValues(new Uint8Array(12))];
const claro = new TextEncoder().encode(JSON.stringify({ em: new Date().toISOString(), avaliacoes }));
const dados = await wc.subtle.encrypt({ name: "AES-GCM", iv }, await chave(senha(), sal, ITER, "encrypt"), claro);
writeFileSync(SAIDA, JSON.stringify({ v: 1, iter: ITER, sal: b64(sal), iv: b64(iv), dados: b64(dados) }) + "\n");
console.log(`Gravado: ${avaliacoes.length} avaliações no total, ${novas.size} de ${de} a ${ate}, ${internas} da equipe ignoradas.`);
