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
  /** Ler e escrever nas conversas em que está. O particular só está nas que tem com stands. */
  | 'chat:conversar'
  /** O chat da equipa: ver os colegas e começar conversas com eles. */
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
  /** O que se passa no mercado da zona e seguir modelos. */
  | 'mercado:ver'
  /** O resumo de segunda-feira sobre a loja. É à parte de ver o mercado, para nunca seguir para um particular. */
  | 'resumo:receber'
  /** Enviar o ficheiro com os carros da loja. */
  | 'stock:gerir'
  /** Pedir propostas a stands. Só o particular. */
  | 'solicitacoes:fazer'
  /** Receber os pedidos dos particulares e decidir quem os trata. */
  | 'solicitacoes:gerir'
  /** Tratar os pedidos que lhe derem. */
  | 'solicitacoes:atender';
