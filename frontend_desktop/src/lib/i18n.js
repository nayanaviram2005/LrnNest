// Menus, page headings and tabs are translated; everything else stays as written.
export const LANGUAGES = [['en', 'English'], ['hi', 'हिन्दी'], ['or', 'ଓଡ଼ିଆ']];

const WORDS = {
  hi: {
    Home: 'होम', Courses: 'कोर्स', Practice: 'अभ्यास', Progress: 'प्रगति', Groups: 'समूह', Live: 'लाइव', Tasks: 'कार्य',
    Ranks: 'रैंक', Compete: 'मुकाबला', Campus: 'कैंपस', Teach: 'पढ़ाएँ', Users: 'उपयोगकर्ता', Colleges: 'कॉलेज', Search: 'खोजें', Study: 'पढ़ाई', Community: 'समुदाय', Settings: 'सेटिंग्स',
    'Assignments and quizzes': 'असाइनमेंट और क्विज़', 'Study groups': 'अध्ययन समूह', 'Join your college': 'अपने कॉलेज से जुड़ें', 'Leaderboard': 'लीडरबोर्ड', 'Submitted': 'जमा किए गए', 'Noticeboard': 'सूचना पट्ट', 'Shared notes': 'साझा नोट्स', 'Past papers': 'पुराने प्रश्नपत्र', 'Syllabus library': 'पाठ्यक्रम संग्रह', 'Buddies & mentors': 'साथी और मार्गदर्शक', 'Placement': 'प्लेसमेंट', 'Doubts': 'शंकाएँ', 'Me & league': 'मैं और लीग', 'Duels': 'द्वंद्व', 'Teams': 'टीमें', 'Sprints': 'स्प्रिंट', 'Helpers': 'सहायक', 'Find groups': 'समूह खोजें', 'Create': 'बनाएँ', 'This week': 'इस सप्ताह', 'Month': 'महीना', 'All time': 'अब तक', 'Explain 3 ways': 'तीन तरह से समझाएँ', 'Flashcards': 'फ़्लैशकार्ड', 'Formula sheet': 'सूत्र पत्र', 'Check my answer': 'मेरा उत्तर जाँचें', 'Mastery map': 'महारत नक्शा', 'Recap': 'सारांश', 'Deadlines': 'अंतिम तिथियाँ', 'Portfolio': 'पोर्टफ़ोलियो', 'Quiz': 'क्विज़', 'Tools': 'औज़ार', 'Class': 'कक्षा', 'Coverage': 'पढ़ाया गया', 'Class insight': 'कक्षा की स्थिति', 'Nudge': 'याद दिलाएँ', 'Question bank': 'प्रश्न बैंक', 'College': 'कॉलेज'
  },
  or: {
    Home: 'ମୂଳପୃଷ୍ଠା', Courses: 'ପାଠ୍ୟକ୍ରମ', Practice: 'ଅଭ୍ୟାସ', Progress: 'ଅଗ୍ରଗତି', Groups: 'ଗୋଷ୍ଠୀ', Live: 'ଲାଇଭ୍', Tasks: 'କାର୍ଯ୍ୟ',
    Ranks: 'ମାନ୍ୟତା', Compete: 'ପ୍ରତିଯୋଗିତା', Campus: 'କ୍ୟାମ୍ପସ୍', Teach: 'ପଢ଼ାନ୍ତୁ', Users: 'ବ୍ୟବହାରକାରୀ', Colleges: 'କଲେଜ', Search: 'ଖୋଜନ୍ତୁ', Study: 'ଅଧ୍ୟୟନ', Community: 'ସମ୍ପ୍ରଦାୟ', Settings: 'ସେଟିଂସ୍',
    'Assignments and quizzes': 'ଆସାଇନମେଣ୍ଟ ଓ କ୍ୱିଜ୍', 'Study groups': 'ଅଧ୍ୟୟନ ଗୋଷ୍ଠୀ', 'Join your college': 'ନିଜ କଲେଜରେ ଯୋଗ ଦିଅନ୍ତୁ', 'Leaderboard': 'ଲିଡରବୋର୍ଡ', 'Submitted': 'ଦାଖଲ ହୋଇଛି', 'Noticeboard': 'ସୂଚନା ଫଳକ', 'Shared notes': 'ସହଭାଗୀ ନୋଟ୍ସ', 'Past papers': 'ପୂର୍ବ ପ୍ରଶ୍ନପତ୍ର', 'Syllabus library': 'ପାଠ୍ୟକ୍ରମ ସଂଗ୍ରହ', 'Buddies & mentors': 'ସାଥୀ ଓ ମାର୍ଗଦର୍ଶକ', 'Placement': 'ପ୍ଲେସମେଣ୍ଟ', 'Doubts': 'ସନ୍ଦେହ', 'Me & league': 'ମୁଁ ଓ ଲିଗ୍', 'Duels': 'ଦ୍ୱନ୍ଦ୍ୱ', 'Teams': 'ଦଳ', 'Sprints': 'ସ୍ପ୍ରିଣ୍ଟ', 'Helpers': 'ସହାୟକ', 'Find groups': 'ଗୋଷ୍ଠୀ ଖୋଜନ୍ତୁ', 'Create': 'ତିଆରି କରନ୍ତୁ', 'This week': 'ଏହି ସପ୍ତାହ', 'Month': 'ମାସ', 'All time': 'ସମସ୍ତ ସମୟ', 'Explain 3 ways': 'ତିନି ପ୍ରକାରେ ବୁଝାନ୍ତୁ', 'Flashcards': 'ଫ୍ଲାସକାର୍ଡ', 'Formula sheet': 'ସୂତ୍ର ପତ୍ର', 'Check my answer': 'ମୋ ଉତ୍ତର ଯାଞ୍ଚ କରନ୍ତୁ', 'Mastery map': 'ଦକ୍ଷତା ମାନଚିତ୍ର', 'Recap': 'ସାରାଂଶ', 'Deadlines': 'ଶେଷ ତାରିଖ', 'Portfolio': 'ପୋର୍ଟଫୋଲିଓ', 'Quiz': 'କ୍ୱିଜ୍', 'Tools': 'ସାଧନ', 'Class': 'ଶ୍ରେଣୀ', 'Coverage': 'ପଢ଼ାଯାଇଥିବା ବିଷୟ', 'Class insight': 'ଶ୍ରେଣୀର ସ୍ଥିତି', 'Nudge': 'ମନେ ପକାନ୍ତୁ', 'Question bank': 'ପ୍ରଶ୍ନ ବ୍ୟାଙ୍କ', 'College': 'କଲେଜ'
  }
};

export const language = () => localStorage.getItem('lang') || 'en';
export const t = (word) => WORDS[language()]?.[word] || word;

export function setLanguage(code) {
  localStorage.setItem('lang', code);
  localStorage.setItem('captionLang', { hi: 'hi-IN', or: 'or-IN' }[code] || 'en-IN');
  window.location.reload();
}
