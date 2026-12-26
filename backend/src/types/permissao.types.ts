export type Permissao =
  /** Fazer, ver e apagar as próprias consultas e links. */
  | 'consultas:proprias'
  /** Nome e morada. */
  | 'conta:editar'
  /** Passar a profissional ou voltar a particular. */
  | 'conta:tipo'
  /** Nome e NIF do stand. */
  | 'loja:editar'
  /** Ver, convidar, suspender e reativar. */
  | 'colaboradores:gerir'
  /** Ver as consultas de todos na loja. */
  | 'consultas:loja'
  /** Conversar, enviar ficheiros e partilhar consultas. */
  | 'chat:usar'
  /** Criar grupos e escolher quem entra. */
  | 'chat:grupos';
