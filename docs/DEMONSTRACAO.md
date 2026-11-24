# Roteiro para a banca

**Duração sugerida: 6 a 8 minutos.** Inicie o sistema antes da aula. Entre com a conta criada pelo instalador, acesse Administração e crie as contas fictícias de operador e consulta que serão usadas. Mantenha a apresentação e o navegador abertos. Os textos abaixo são exemplos didáticos de preenchimento.

| Momento | Mostre | O que observar |
|---|---|---|
| 0:00–0:40 | Painel e menu | Contagens vêm do banco e dependem do perfil |
| 0:40–1:40 | RoPA | O protocolo permanece após edição e atualização da página |
| 1:40–2:45 | Consentimento | Registro pendente, conferência e revogação aparecem na sequência histórica |
| 2:45–3:50 | Titular | Uma solicitação de correção avança da triagem ao registro do retorno |
| 3:50–4:50 | Incidente | O encarregado pode começar com gravidade não apurada e registrar a decisão depois |
| 4:50–6:00 | Relatório | A prévia de agregação e o JSON aprovado têm os mesmos grupos e totais |
| 6:00–7:00 | Perfil de consulta | Outro login vê o RoPA salvo; a rota de incidentes abre a tela de acesso restrito |

## Dados para preencher sem improviso

1. **RoPA.** Nome “Inscrição em oficina fictícia”, finalidade “Organizar turmas”, categorias “Contato, faixa etária”, titulares “Participantes”, base “Hipótese em avaliação no exercício”, armazenamento “Banco local do laboratório”, retenção “Até revisão no fim do exercício”, compartilhamento “Sem destinatário externo”, responsável “Equipe de oficinas”. Salve, edite a finalidade, volte à lista e busque “oficina”. Atualize a página.
2. **Consentimento.** Use menor MEN-01 e responsável RESP-01. Vínculo “Responsável legal”, finalidade “Participação na oficina”, termo “v1”, evidência “Termo fictício A”. Registre a declaração explícita. Como encarregado ou administrador, informe a referência da conferência e valide. Revogue com motivo fictício e abra as entradas do histórico. Em nova versão, use “v2” e “Termo fictício B”. A versão volta a aguardar conferência.
3. **Solicitação.** Use TIT-02, contato “retorno@example.org”, canal “Telefônico”, direito “Correção”, descrição “Atualizar contato do exercício”. Atribua a “Equipe de atendimento”, registre como verificou a legitimidade e escolha Confirmada. Grave a resposta interna e encerre com o registro do retorno pelo canal escolhido. A equipe pode deixar a legitimidade pendente e voltar à triagem antes de responder.
4. **Incidente.** Descreva “Arquivo fictício disponibilizado à equipe incorreta”, sistema “Pasta de treinamento”, descoberta na data da apresentação, gravidade “Não apurada”, medida “Recolhimento da cópia de treino”. Investigue, documente alcance e contenção. Escolha e fundamente uma decisão interna sobre comunicação. Registre o resultado antes de encerrar.
5. **Relatório.** Selecione “Atendimentos fictícios”, finalidade “Exercício de impacto”, campo “Canal” e “Agregação”. Gere a prévia. A fonte didática tem 12 linhas sintéticas distribuídas entre três canais. Justifique a revisão, aprove e exporte. Abra o JSON e compare as três contagens de quatro com a tela. Repita com pseudonimização para mostrar os códigos derivados por execução.
6. **Acesso e persistência.** Copie a URL de um incidente fictício, saia e entre com perfil Consulta. Abra a URL copiada e mostre a restrição. Volte ao painel e procure o RoPA salvo anteriormente.

## Fala curta para quem apresenta o back-end

“Minha parte foi transformar as ações das telas em registros que permanecem no banco. Quando alguém revoga um consentimento, por exemplo, o servidor verifica o perfil da pessoa e grava a mudança junto com o histórico. Se uma dessas gravações falhar, a operação é desfeita. Na demonstração, também dá para ver essa proteção no relatório: a API só libera o arquivo depois que a prévia passa pela revisão.”
