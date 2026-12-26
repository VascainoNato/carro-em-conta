import { PAUSA_MINUTOS, SENHA_SEM_ANTIGA_MINUTOS } from '../config/conta.ts';
import { hashToken, tratarConta } from '../hooks/conta.hook.ts';
import { confereSenha, erroDaSenha, hashSenha } from '../hooks/senha.hook.ts';
import { ErroApi } from '../middlewares/erroApi.ts';
import { contaPorEmail, contaPorId, mudarSenha } from '../models/conta.model.ts';
import { contarFalha, devolverFalha, segundosDePausa } from '../models/limite.model.ts';
import { apagarOutrasSessoes, entrouPorCodigo } from '../models/sessao.model.ts';
import type { Conta } from '../types/conta.types.ts';
import type { Db } from '../types/db.types.ts';
import type { ContextoContas } from '../types/sessao.types.ts';
import { abrirSessao, emPausa, PAUSA } from './sessao.service.ts';

const noCampo = (campo: string, mensagem: string) => new ErroApi(400, 'PEDIDO_INVALIDO', 'Há campos por corrigir.', [{ campo, mensagem }]);

/** Conta a tentativa antes de comparar. As falhas somam-se às dos códigos do mesmo email. */
async function comparar(db: Db, email: string, senha: string, hash: string | null | undefined): Promise<boolean> {
  const falha = await contarFalha(db, email, PAUSA);
  if (!falha) throw emPausa(await segundosDePausa(db, email) || 1);
  if (await confereSenha(senha, hash)) { await devolverFalha(db, email); return true; }
  if (falha.parou) throw emPausa(PAUSA_MINUTOS * 60);
  return false;
}

/** A resposta é a mesma sem conta, sem palavra-passe definida ou com ela errada. */
export async function entrarComSenha({ db }: ContextoContas, email: string, senha: string): Promise<{ token: string; conta: Conta }> {
  const id = await contaPorEmail(db, email), linha = id && await contaPorId(db, id);
  if (!await comparar(db, email, senha, linha?.senha_hash) || !id) throw new ErroApi(400, 'CREDENCIAIS_INVALIDAS', 'O email ou a palavra-passe não estão certos.');
  return abrirSessao(db, id);
}

/** Pede a antiga, a não ser que a conta não tenha nenhuma ou que se tenha acabado de entrar com um código do email. As outras sessões acabam. */
export async function definirSenha({ db, avisos }: ContextoContas, conta: Conta, token: string, { senha, atual }: { senha: string; atual?: string }): Promise<Conta> {
  const erro = erroDaSenha(senha, conta.nome);
  if (erro) throw noCampo('senha', erro);
  const sessao = hashToken(token), linha = await contaPorId(db, conta.id);
  if (linha.senha_hash && !await entrouPorCodigo(db, sessao, SENHA_SEM_ANTIGA_MINUTOS)) {
    if (!atual) throw noCampo('atual', 'Escreva a palavra-passe atual.');
    if (!await comparar(db, conta.email, atual, linha.senha_hash)) throw noCampo('atual', 'A palavra-passe atual não está certa.');
  }
  await mudarSenha(db, conta.id, await hashSenha(senha));
  for (const s of await apagarOutrasSessoes(db, conta.id, sessao)) avisos.fecharSessao(s);
  return tratarConta(await contaPorId(db, conta.id));
}
