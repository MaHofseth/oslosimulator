/** What the assistant at Big Dipper says, and what it means. Recorded by tools/voice.mjs, so this must run in Node without a build. */
export const LINES = {
  hello: ['Hei hei! Bare si ifra hvis du trenger hjelp.', 'Hi! Just let me know if you need any help.'],
  again: ['Hei igjen! Så hyggelig.', 'Hello again! How nice.'],
  browse: ['Ta deg god tid. De beste platene står ofte bakerst.', 'Take your time. The best records are often at the back.'],
  taste: ['Å, den er kjempefin! Den spiller jeg hjemme hele tiden.', 'Oh, that one is lovely! I play it at home all the time.'],
  ring: ['Skal vi se. Vil du betale med kort?', 'Let me see. Paying by card?'],
  thanks: ['Tusen takk! Kos deg med platene.', 'Thank you so much! Enjoy the records.'],
  wait: ['Hallo! Du må betale for platene først.', 'Hello! You need to pay for the records first.'],
  bye: ['Ha det bra!', 'Bye!'],
  // Given flowers.
  flowers: ['Å! Er de til meg?', 'Oh! Are they for me?'],
  more: ['Enda flere? Du er jo altfor snill!', 'Even more? You are far too kind!'],
  blush: ['Tusen takk! Nå blir jeg helt rød.', 'Thank you so much! Now I’m blushing.'],
  // The boss, behind the door for staff only.
  boss1: ['Hysj! Kun ansatte her. Men en lasskjørerdram må man da få ta seg. Skål!', 'Shh! Staff only. But a man must be allowed a haulier’s dram. Cheers!'],
  boss2: ['Hva er det du ser på? Dette er jo bare en liten en!', 'What are you looking at? This is only a small one!'],
} as const;
export type LineId = keyof typeof LINES;
export const lineFile = (id: string): string => `shop-${id}.m4a`;
