import type { PackItem } from './packTypes'

const litany = (lines: string[], response: string) => lines.map((l) => `${l}, ${response}`).join('\n')

const KYRIE = `Lord, have mercy on us.
Christ, have mercy on us.
Lord, have mercy on us.
Christ, hear us.
Christ, graciously hear us.
God the Father of Heaven, have mercy on us.
God the Son, Redeemer of the world, have mercy on us.
God the Holy Spirit, have mercy on us.
Holy Trinity, one God, have mercy on us.`

const AGNUS = `Lamb of God, who takes away the sins of the world, spare us, O Lord.
Lamb of God, who takes away the sins of the world, graciously hear us, O Lord.
Lamb of God, who takes away the sins of the world, have mercy on us.`

/** Traditional Catholic prayers in the public domain, in English. Added only when the person picks them. */
export const PACK_EN: PackItem[] = [
  {
    key: 'pai-nosso', kind: 'PRAYER', name: 'Our Father', purpose: 'The prayer Jesus taught', description: '', beads: 1, days: 9,
    body: `Our Father, who art in heaven, hallowed be thy name; thy kingdom come; thy will be done on earth as it is in heaven.
Give us this day our daily bread; and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil. Amen.`,
  },
  {
    key: 'ave-maria', kind: 'PRAYER', name: 'Hail Mary', purpose: 'Greeting to Our Lady', description: '', beads: 1, days: 9,
    body: `Hail Mary, full of grace, the Lord is with thee; blessed art thou among women, and blessed is the fruit of thy womb, Jesus.
Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.`,
  },
  {
    key: 'gloria', kind: 'PRAYER', name: 'Glory Be', purpose: 'Praise of the Holy Trinity', description: '', beads: 1, days: 9,
    body: 'Glory be to the Father, and to the Son, and to the Holy Spirit. As it was in the beginning, is now, and ever shall be, world without end. Amen.',
  },
  {
    key: 'credo', kind: 'PRAYER', name: "Apostles' Creed", purpose: 'Profession of faith', description: '', beads: 1, days: 9,
    body: `I believe in God, the Father almighty, Creator of heaven and earth; and in Jesus Christ, his only Son, our Lord, who was conceived by the Holy Spirit, born of the Virgin Mary, suffered under Pontius Pilate, was crucified, died and was buried; he descended into hell; on the third day he rose again from the dead; he ascended into heaven, and is seated at the right hand of God the Father almighty; from there he will come to judge the living and the dead.
I believe in the Holy Spirit, the holy Catholic Church, the communion of saints, the forgiveness of sins, the resurrection of the body, and life everlasting. Amen.`,
  },
  {
    key: 'salve-rainha', kind: 'PRAYER', name: 'Hail, Holy Queen', purpose: 'Plea to Our Lady', description: '', beads: 1, days: 9,
    body: `Hail, holy Queen, Mother of mercy, our life, our sweetness and our hope. To thee do we cry, poor banished children of Eve. To thee do we send up our sighs, mourning and weeping in this valley of tears. Turn then, most gracious advocate, thine eyes of mercy toward us, and after this our exile show unto us the blessed fruit of thy womb, Jesus. O clement, O loving, O sweet Virgin Mary.
V. Pray for us, O holy Mother of God.
R. That we may be made worthy of the promises of Christ. Amen.`,
  },
  {
    key: 'santo-anjo', kind: 'PRAYER', name: 'Guardian Angel Prayer', purpose: 'To your guardian angel', description: '', beads: 1, days: 9,
    body: "Angel of God, my guardian dear, to whom God's love commits me here, ever this day be at my side, to light and guard, to rule and guide. Amen.",
  },
  {
    key: 'ato-contricao', kind: 'PRAYER', name: 'Act of Contrition', purpose: 'Sorrow for sin', description: '', beads: 1, days: 9,
    body: 'O my God, I am heartily sorry for having offended thee, and I detest all my sins because of thy just punishments, but most of all because they offend thee, my God, who art all good and deserving of all my love. I firmly resolve, with the help of thy grace, to sin no more and to avoid the near occasion of sin. Amen.',
  },
  {
    key: 'angelus', kind: 'PRAYER', name: 'The Angelus', purpose: 'Remembering the Incarnation at midday', description: 'Traditionally prayed at 6 am, noon and 6 pm.', beads: 1, days: 9,
    body: `V. The Angel of the Lord declared unto Mary.
R. And she conceived of the Holy Spirit.
Hail Mary…
V. Behold the handmaid of the Lord.
R. Be it done unto me according to thy word.
Hail Mary…
V. And the Word was made flesh.
R. And dwelt among us.
Hail Mary…
V. Pray for us, O holy Mother of God.
R. That we may be made worthy of the promises of Christ.
Let us pray: Pour forth, we beseech thee, O Lord, thy grace into our hearts, that we, to whom the incarnation of Christ, thy Son, was made known by the message of an angel, may by his passion and cross be brought to the glory of his resurrection. Through the same Christ our Lord. Amen.`,
  },
  {
    key: 'terco', kind: 'PRAYER', name: 'The Rosary', purpose: "The day's five mysteries", description: 'The counter follows the 50 Hail Marys, decade by decade.', beads: 50, days: 9,
    body: `In the name of the Father, and of the Son, and of the Holy Spirit. Amen.
To begin: the Apostles' Creed, 1 Our Father, 3 Hail Marys and 1 Glory Be.
For each mystery: announce it, then pray 1 Our Father, 10 Hail Marys and 1 Glory Be, and: O my Jesus, forgive us our sins, save us from the fires of hell, lead all souls to heaven, especially those in most need of thy mercy.
To end: Hail, Holy Queen.

Joyful Mysteries (Monday and Saturday): the Annunciation; the Visitation; the Nativity; the Presentation in the Temple; the Finding in the Temple.
Sorrowful Mysteries (Tuesday and Friday): the Agony in the Garden; the Scourging at the Pillar; the Crowning with Thorns; the Carrying of the Cross; the Crucifixion.
Glorious Mysteries (Wednesday and Sunday): the Resurrection; the Ascension; the Descent of the Holy Spirit; the Assumption; the Coronation of Mary.
Luminous Mysteries (Thursday): the Baptism in the Jordan; the Wedding at Cana; the Proclamation of the Kingdom; the Transfiguration; the Institution of the Eucharist.`,
  },
  {
    key: 'ladainha-nossa-senhora', kind: 'LITANY', name: 'Litany of Loreto', purpose: 'Praise and plea to the Virgin Mary', description: 'Litany of the Blessed Virgin Mary.', beads: 1, days: 9,
    body: `${KYRIE}
${litany(['Holy Mary', 'Holy Mother of God', 'Holy Virgin of virgins', 'Mother of Christ', 'Mother of the Church', 'Mother of mercy', 'Mother of divine grace', 'Mother of hope',
      'Mother most pure', 'Mother most chaste', 'Mother inviolate', 'Mother undefiled', 'Mother most amiable', 'Mother most admirable', 'Mother of good counsel',
      'Mother of our Creator', 'Mother of our Saviour', 'Virgin most prudent', 'Virgin most venerable', 'Virgin most renowned', 'Virgin most powerful',
      'Virgin most merciful', 'Virgin most faithful', 'Mirror of justice', 'Seat of wisdom', 'Cause of our joy', 'Spiritual vessel', 'Vessel of honour',
      'Singular vessel of devotion', 'Mystical rose', 'Tower of David', 'Tower of ivory', 'House of gold', 'Ark of the covenant', 'Gate of heaven', 'Morning star',
      'Health of the sick', 'Refuge of sinners', 'Solace of migrants', 'Comfort of the afflicted', 'Help of Christians', 'Queen of Angels', 'Queen of Patriarchs',
      'Queen of Prophets', 'Queen of Apostles', 'Queen of Martyrs', 'Queen of Confessors', 'Queen of Virgins', 'Queen of all Saints',
      'Queen conceived without original sin', 'Queen assumed into heaven', 'Queen of the most holy Rosary', 'Queen of families', 'Queen of peace'], 'pray for us.')}
${AGNUS}
V. Pray for us, O holy Mother of God.
R. That we may be made worthy of the promises of Christ.
Let us pray: Grant, we beseech thee, O Lord God, that we thy servants may enjoy perpetual health of mind and body; and by the glorious intercession of the Blessed Mary, ever Virgin, be delivered from present sorrow and enter into the joy of eternal happiness. Through Christ our Lord. Amen.`,
  },
  {
    key: 'ladainha-sagrado-coracao', kind: 'LITANY', name: 'Litany of the Sacred Heart', purpose: 'Adoration of the Heart of Jesus', description: '', beads: 1, days: 9,
    body: `${KYRIE}
${litany(['Son of the eternal Father', 'formed by the Holy Spirit in the womb of the Virgin Mother', 'substantially united to the Word of God', 'of infinite majesty',
      'sacred temple of God', 'tabernacle of the Most High', 'house of God and gate of heaven', 'burning furnace of charity', 'abode of justice and love',
      'full of goodness and love', 'abyss of all virtues', 'most worthy of all praise', 'king and centre of all hearts',
      'in whom are all the treasures of wisdom and knowledge', 'in whom dwells the fullness of divinity', 'in whom the Father was well pleased',
      'of whose fullness we have all received', 'desire of the everlasting hills', 'patient and most merciful', 'enriching all who invoke thee',
      'fountain of life and holiness', 'propitiation for our sins', 'loaded down with opprobrium', 'bruised for our offences', 'obedient unto death',
      'pierced with a lance', 'source of all consolation', 'our life and resurrection', 'our peace and reconciliation', 'victim for sin',
      'salvation of those who trust in thee', 'hope of those who die in thee', 'delight of all the saints'].map((x) => `Heart of Jesus, ${x}`), 'have mercy on us.')}
${AGNUS}
V. Jesus, meek and humble of heart,
R. Make our hearts like unto thine.
Let us pray: Almighty and everlasting God, look upon the Heart of thy well-beloved Son and upon the praises and satisfaction which he offers thee in the name of sinners; and to those who implore thy mercy, in thy great goodness grant forgiveness in the name of the same Jesus Christ, thy Son, who lives and reigns with thee for ever and ever. Amen.`,
  },
  {
    key: 'novena-espirito-santo', kind: 'NOVENA', name: 'Novena to the Holy Spirit', purpose: 'Asking for the light and gifts of the Holy Spirit', description: 'Pray the same prayer for nine days, with your intention.', beads: 1, days: 9,
    body: `Come, Holy Spirit, fill the hearts of thy faithful and kindle in them the fire of thy love.
V. Send forth thy Spirit and they shall be created.
R. And thou shalt renew the face of the earth.
Let us pray: O God, who by the light of the Holy Spirit didst instruct the hearts of the faithful, grant that by the same Holy Spirit we may be truly wise and ever enjoy his consolations. Through Christ our Lord. Amen.
Make your intention, then pray 1 Our Father, 1 Hail Mary and 1 Glory Be.`,
  },
]
