import type { PackItem } from './packTypes'

const litany = (lines: string[], response: string) => lines.map((l) => `${l}, ${response}`).join('\n')

const KYRIE = `Senhor, tende piedade de nós.
Cristo, tende piedade de nós.
Senhor, tende piedade de nós.
Cristo, ouvi-nos.
Cristo, atendei-nos.
Deus Pai do céu, tende piedade de nós.
Deus Filho, Redentor do mundo, tende piedade de nós.
Deus Espírito Santo, tende piedade de nós.
Santíssima Trindade, que sois um só Deus, tende piedade de nós.`

const AGNUS = `Cordeiro de Deus, que tirais o pecado do mundo, perdoai-nos, Senhor.
Cordeiro de Deus, que tirais o pecado do mundo, ouvi-nos, Senhor.
Cordeiro de Deus, que tirais o pecado do mundo, tende piedade de nós.`

/** Traditional Catholic prayers in the public domain, in Portuguese. Added only when the person picks them. */
export const PACK_PT: PackItem[] = [
  {
    key: 'pai-nosso', kind: 'PRAYER', name: 'Pai-Nosso', purpose: 'A oração que Jesus ensinou', description: '', beads: 1, days: 9,
    body: `Pai nosso que estais nos céus, santificado seja o vosso nome; venha a nós o vosso reino; seja feita a vossa vontade, assim na terra como no céu.
O pão nosso de cada dia nos dai hoje; perdoai-nos as nossas ofensas, assim como nós perdoamos a quem nos tem ofendido; e não nos deixeis cair em tentação, mas livrai-nos do mal. Amém.`,
  },
  {
    key: 'ave-maria', kind: 'PRAYER', name: 'Ave-Maria', purpose: 'Saudação a Nossa Senhora', description: '', beads: 1, days: 9,
    body: `Ave Maria, cheia de graça, o Senhor é convosco; bendita sois vós entre as mulheres, e bendito é o fruto do vosso ventre, Jesus.
Santa Maria, Mãe de Deus, rogai por nós, pecadores, agora e na hora de nossa morte. Amém.`,
  },
  {
    key: 'gloria', kind: 'PRAYER', name: 'Glória', purpose: 'Louvor à Santíssima Trindade', description: '', beads: 1, days: 9,
    body: 'Glória ao Pai, ao Filho e ao Espírito Santo. Como era no princípio, agora e sempre. Amém.',
  },
  {
    key: 'credo', kind: 'PRAYER', name: 'Credo', purpose: 'Profissão de fé (Símbolo dos Apóstolos)', description: '', beads: 1, days: 9,
    body: `Creio em Deus Pai todo-poderoso, criador do céu e da terra; e em Jesus Cristo, seu único Filho, nosso Senhor, que foi concebido pelo poder do Espírito Santo; nasceu da Virgem Maria; padeceu sob Pôncio Pilatos, foi crucificado, morto e sepultado; desceu à mansão dos mortos; ressuscitou ao terceiro dia; subiu aos céus; está sentado à direita de Deus Pai todo-poderoso, donde há de vir a julgar os vivos e os mortos.
Creio no Espírito Santo, na santa Igreja Católica, na comunhão dos santos, na remissão dos pecados, na ressurreição da carne, na vida eterna. Amém.`,
  },
  {
    key: 'salve-rainha', kind: 'PRAYER', name: 'Salve-Rainha', purpose: 'Súplica a Nossa Senhora', description: '', beads: 1, days: 9,
    body: `Salve, Rainha, Mãe de misericórdia, vida, doçura e esperança nossa, salve! A vós bradamos, os degredados filhos de Eva. A vós suspiramos, gemendo e chorando neste vale de lágrimas. Eia, pois, advogada nossa, esses vossos olhos misericordiosos a nós volvei. E depois deste desterro, mostrai-nos Jesus, bendito fruto do vosso ventre. Ó clemente, ó piedosa, ó doce sempre Virgem Maria.
V. Rogai por nós, santa Mãe de Deus.
R. Para que sejamos dignos das promessas de Cristo. Amém.`,
  },
  {
    key: 'santo-anjo', kind: 'PRAYER', name: 'Santo Anjo', purpose: 'Ao anjo da guarda', description: '', beads: 1, days: 9,
    body: 'Santo Anjo do Senhor, meu zeloso guardador, se a ti me confiou a piedade divina, sempre me rege, me guarda, me governa e me ilumina. Amém.',
  },
  {
    key: 'ato-contricao', kind: 'PRAYER', name: 'Ato de Contrição', purpose: 'Arrependimento dos pecados', description: '', beads: 1, days: 9,
    body: 'Senhor meu Jesus Cristo, Deus e Homem verdadeiro, Criador e Redentor meu, por serdes vós quem sois, sumamente bom e digno de ser amado sobre todas as coisas, e porque vos amo e estimo, pesa-me, Senhor, de todo o meu coração, de vos ter ofendido; e proponho firmemente, ajudado com os auxílios da vossa divina graça, emendar-me e nunca mais vos tornar a ofender; espero alcançar o perdão de minhas culpas pela vossa infinita misericórdia. Amém.',
  },
  {
    key: 'angelus', kind: 'PRAYER', name: 'Angelus', purpose: 'Memória da Encarnação, ao meio-dia', description: 'Tradicionalmente rezado às 6h, ao meio-dia e às 18h.', beads: 1, days: 9,
    body: `V. O Anjo do Senhor anunciou a Maria.
R. E ela concebeu do Espírito Santo.
Ave Maria…
V. Eis aqui a serva do Senhor.
R. Faça-se em mim segundo a vossa palavra.
Ave Maria…
V. E o Verbo se fez carne.
R. E habitou entre nós.
Ave Maria…
V. Rogai por nós, santa Mãe de Deus.
R. Para que sejamos dignos das promessas de Cristo.
Oremos: Infundi, Senhor, nós vos pedimos, a vossa graça em nossas almas, para que nós, que pela anunciação do Anjo conhecemos a encarnação de Jesus Cristo, vosso Filho, por sua paixão e morte na cruz sejamos conduzidos à glória da ressurreição. Pelo mesmo Cristo, nosso Senhor. Amém.`,
  },
  {
    key: 'terco', kind: 'PRAYER', name: 'Terço', purpose: 'Os cinco mistérios do dia', description: 'O contador acompanha as 50 Ave-Marias, de dezena em dezena.', beads: 50, days: 9,
    body: `Em nome do Pai, do Filho e do Espírito Santo. Amém.
No início: Credo, 1 Pai-Nosso, 3 Ave-Marias e 1 Glória.
Em cada mistério: anuncie o mistério, reze 1 Pai-Nosso, 10 Ave-Marias e 1 Glória, e a jaculatória: Ó meu Jesus, perdoai-nos, livrai-nos do fogo do inferno, levai as almas todas para o céu e socorrei principalmente as que mais precisarem.
No fim: Salve-Rainha.

Mistérios Gozosos (segunda e sábado): a anunciação do Anjo a Maria; a visita de Maria a Isabel; o nascimento de Jesus; a apresentação de Jesus no Templo; o encontro de Jesus no Templo.
Mistérios Dolorosos (terça e sexta): a agonia de Jesus no Horto; a flagelação; a coroação de espinhos; Jesus carrega a cruz; a crucificação e morte de Jesus.
Mistérios Gloriosos (quarta e domingo): a ressurreição; a ascensão; a vinda do Espírito Santo; a assunção de Maria; a coroação de Maria.
Mistérios Luminosos (quinta): o batismo no Jordão; as bodas de Caná; o anúncio do Reino; a transfiguração; a instituição da Eucaristia.`,
  },
  {
    key: 'ladainha-nossa-senhora', kind: 'LITANY', name: 'Ladainha de Nossa Senhora', purpose: 'Louvor e súplica à Virgem Maria', description: 'Ladainha Lauretana.', beads: 1, days: 9,
    body: `${KYRIE}
${litany(['Santa Maria', 'Santa Mãe de Deus', 'Santa Virgem das virgens', 'Mãe de Cristo', 'Mãe da Igreja', 'Mãe da misericórdia', 'Mãe da divina graça', 'Mãe da esperança',
      'Mãe puríssima', 'Mãe castíssima', 'Mãe imaculada', 'Mãe intacta', 'Mãe amável', 'Mãe admirável', 'Mãe do bom conselho', 'Mãe do Criador', 'Mãe do Salvador',
      'Virgem prudentíssima', 'Virgem venerável', 'Virgem louvável', 'Virgem poderosa', 'Virgem clemente', 'Virgem fiel', 'Espelho de justiça', 'Sede de sabedoria',
      'Causa da nossa alegria', 'Vaso espiritual', 'Vaso honorífico', 'Vaso insigne de devoção', 'Rosa mística', 'Torre de Davi', 'Torre de marfim', 'Casa de ouro',
      'Arca da aliança', 'Porta do céu', 'Estrela da manhã', 'Saúde dos enfermos', 'Refúgio dos pecadores', 'Consolo dos migrantes', 'Consoladora dos aflitos',
      'Auxílio dos cristãos', 'Rainha dos Anjos', 'Rainha dos Patriarcas', 'Rainha dos Profetas', 'Rainha dos Apóstolos', 'Rainha dos Mártires', 'Rainha dos Confessores',
      'Rainha das Virgens', 'Rainha de todos os Santos', 'Rainha concebida sem pecado original', 'Rainha elevada ao céu', 'Rainha do sacratíssimo Rosário',
      'Rainha da família', 'Rainha da paz'], 'rogai por nós.')}
${AGNUS}
V. Rogai por nós, santa Mãe de Deus.
R. Para que sejamos dignos das promessas de Cristo.
Oremos: Senhor Deus, nós vos suplicamos que concedais aos vossos servos perpétua saúde de alma e de corpo; e que, pela gloriosa intercessão da bem-aventurada sempre Virgem Maria, sejamos livres da presente tristeza e gozemos da eterna alegria. Por Cristo, nosso Senhor. Amém.`,
  },
  {
    key: 'ladainha-sagrado-coracao', kind: 'LITANY', name: 'Ladainha do Sagrado Coração de Jesus', purpose: 'Adoração ao Coração de Jesus', description: '', beads: 1, days: 9,
    body: `${KYRIE}
${litany(['Filho do Pai eterno', 'formado pelo Espírito Santo no seio da Virgem Mãe', 'unido substancialmente ao Verbo de Deus', 'de majestade infinita',
      'templo santo de Deus', 'tabernáculo do Altíssimo', 'casa de Deus e porta do céu', 'fornalha ardente de caridade', 'receptáculo de justiça e de amor',
      'cheio de bondade e de amor', 'abismo de todas as virtudes', 'digníssimo de todo louvor', 'rei e centro de todos os corações',
      'no qual estão todos os tesouros da sabedoria e da ciência', 'no qual habita toda a plenitude da divindade', 'no qual o Pai pôs as suas complacências',
      'de cuja plenitude todos nós recebemos', 'desejo das colinas eternas', 'paciente e de muita misericórdia', 'rico para todos que vos invocam',
      'fonte de vida e de santidade', 'propiciação por nossos pecados', 'saturado de opróbrios', 'esmagado de dor por causa de nossos crimes',
      'feito obediente até a morte', 'atravessado pela lança', 'fonte de toda consolação', 'nossa vida e ressurreição', 'nossa paz e reconciliação',
      'vítima dos pecadores', 'salvação dos que em vós esperam', 'esperança dos que morrem em vós', 'delícia de todos os santos'].map((x) => `Coração de Jesus, ${x}`), 'tende piedade de nós.')}
${AGNUS}
V. Jesus, manso e humilde de coração,
R. Fazei o nosso coração semelhante ao vosso.
Oremos: Deus onipotente e eterno, olhai para o Coração do vosso Filho muito amado e para os louvores e satisfações que ele vos oferece em nome dos pecadores; e aos que imploram a vossa misericórdia concedei benigno o perdão, em nome do mesmo Jesus Cristo, vosso Filho, que convosco vive e reina por todos os séculos dos séculos. Amém.`,
  },
  {
    key: 'novena-espirito-santo', kind: 'NOVENA', name: 'Novena ao Espírito Santo', purpose: 'Pedir a luz e os dons do Espírito Santo', description: 'Reze a mesma oração por nove dias, com o seu pedido.', beads: 1, days: 9,
    body: `Vinde, Espírito Santo, enchei os corações dos vossos fiéis e acendei neles o fogo do vosso amor.
V. Enviai o vosso Espírito e tudo será criado.
R. E renovareis a face da terra.
Oremos: Ó Deus, que instruístes os corações dos vossos fiéis com a luz do Espírito Santo, concedei-nos que, no mesmo Espírito, saibamos o que é reto e gozemos sempre de sua consolação. Por Cristo, nosso Senhor. Amém.
Faça o seu pedido e reze 1 Pai-Nosso, 1 Ave-Maria e 1 Glória.`,
  },
]
