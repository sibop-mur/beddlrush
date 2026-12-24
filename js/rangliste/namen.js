// Welche Namen in der Rangliste und im Duell erlaubt sind.
// Die Datenbank prüft gleich (supabase-namen.sql): Änderungen an den Listen auch dort nachführen.
const MIN = 2;

// Kommt eines davon irgendwo im Namen vor, ist er tabu. Nur Wörter, die in keinem normalen Namen stecken.
const RUDE_PARTS =
  'hurensohn hurens huresohn hueresohn hitler siegheil goebbels holocaust auschwitz arschloch arschgeige arschfick ficken ficker fickdi fickt ' +
  'fotze schlampe nutte wichser wixer missgeburt schwuchtel spast pimmel titten scheiss scheisse schafseckel kinderfick ' +
  'fuck motherf bitch nigger nigga faggot whore asshole pussy penis vagina porno cumshot blowjob ' +
  'siktir sikerim aminakoy orospu yarrak yarak amcik pezevenk gotveren kahpe ' +
  'vaffanculo stronzo puttana minchia putain connard encule hijodeputa pendejo kurwa pizda jebem jebote qifsha';
// Nur als ganzes Wort: Churer, Marsch, Musik, Ignazio oder Kanal sind in Ordnung
const RUDE_WORDS =
  'hure huren huere arsch arsche fick neger nazi nazis sex sexy anal anus kacke pisse piss shit cunt cock dildo porn slut rape kkk ' +
  'spasti mongo kanake muschi schwanz bastard sik sikim amk pic ibne puta puto merde cazzo rapist culo picka kurva kurve pidhi';
const RESERVED = ['admin', 'administrator', 'moderator', 'support', 'system', 'beddlrush', 'anonym', 'gegenuber'];

// auch in die Länge gezogen: fuuuck. Doppelte Buchstaben müssen doppelt bleiben, sonst wäre Nigeria verboten.
const anyOf = list => list.replace(/[a-z]/g, '$&+').replaceAll(' ', '|');
const PARTS = new RegExp(anyOf(RUDE_PARTS));
const WORDS = new RegExp(`^(?:${anyOf(RUDE_WORDS)})$`);

const LEET = { 0: 'o', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '€': 'e', ß: 'ss' };
// nur Buchstaben, ohne Akzente; die 1 kann ein i oder ein l sein. Bindestrich, Punkt und Ähnliches trennen Wörter
const plain = (txt, one) =>
  txt
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[1!|]/g, one)
    .replace(/[034578@$€ß]/g, z => LEET[z])
    .replace(/[-._,:;'*+/&~=]/g, ' ')
    .replace(/[^a-z ]/g, '');

export function isRude(name) {
  if (/1488/.test(name)) return true;
  return ['i', 'l'].some(one => {
    const words = plain(String(name), one);
    const joined = words.replace(/ /g, '');
    // zusammengesetzt prüfen, falls der Name zerstückelt ist (s e x). Ein Vorname mit Initiale wie Anna L ist in Ordnung
    const initial = /[a-z]{3} +[a-z] *$/.test(words);
    return PARTS.test(joined) || (!initial && WORDS.test(joined)) || words.split(' ').some(w => WORDS.test(w));
  });
}

// Grund, warum ein Name nicht geht, oder '' wenn alles in Ordnung ist
export function nameProblem(name) {
  const n = String(name ?? '').trim();
  if (!n) return 'Wähl zuerst einen Namen.';
  if ((n.match(/[\p{L}\p{N}]/gu) || []).length < MIN) return `Nimm mindestens ${MIN} Buchstaben oder Zahlen.`;
  if (isRude(n)) return 'Dieser Name geht leider nicht. Nimm bitte einen anderen.';
  if (RESERVED.includes(plain(n, 'i').replace(/ /g, ''))) {
    return 'Dieser Name ist reserviert. Nimm bitte einen anderen.';
  }
  return '';
}
