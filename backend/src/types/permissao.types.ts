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
  /** Nomear gerentes, convidá-los e suspendê-los. */
  | 'colaboradores:funcoes'
  /** Ver as consultas de todos na loja. */
  | 'consultas:loja'
  /** Conversar, enviar ficheiros e partilhar consultas. */
  | 'chat:usar'
  /** Criar grupos e escolher quem entra. */
  | 'chat:grupos'
  /** O quadro com as próprias consultas. */
  | 'processos:usar'
  /** Aprovar, alterar ou recusar as consultas da loja. */
  | 'processos:decidir'
  /** Mudar as colunas do quadro da loja. */
  | 'quadro:editar'
  /** Minha Garagem. */
  | 'garagem:usar'
  /** O que se passa no mercado da zona. */
  | 'mercado:ver'
  /** Enviar o ficheiro com os carros da loja. */
  | 'stock:gerir';
