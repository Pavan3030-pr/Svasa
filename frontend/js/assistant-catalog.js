/* Canonical quick questions shared by the browser and verified API. */
(function(root,factory){'use strict';const catalog=factory();if(typeof module==='object'&&module.exports)module.exports=catalog;else root.SvasaAssistantCatalog=catalog;})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
const questions={
 en:['Can I run outside?','Do I need a mask?','Best time to go out?','Should I open windows?','Is it safe for my child?','What is polluting the air?'],
 hi:['क्या मैं बाहर दौड़ सकता हूँ?','क्या मुझे मास्क चाहिए?','बाहर जाने का सबसे अच्छा समय?','क्या खिड़कियाँ खोलूँ?','क्या यह मेरे बच्चे के लिए सुरक्षित है?','हवा में क्या प्रदूषण है?'],
 te:['నేను బయట పరిగెత్తవచ్చా?','నాకు మాస్క్ అవసరమా?','బయటకు వెళ్లడానికి ఉత్తమ సమయం?','కిటికీలు తెరవాలా?','ఇది నా బిడ్డకు సురక్షితమా?','గాలిలో ఏ కాలుష్యం ఉంది?'],
 ta:['நான் வெளியே ஓடலாமா?','எனக்கு முகக்கவசம் தேவையா?','வெளியே செல்ல சிறந்த நேரம்?','ஜன்னல்களைத் திறக்கலாமா?','இது என் குழந்தைக்கு பாதுகாப்பானதா?','காற்றில் என்ன மாசு உள்ளது?'],
 bn:['আমি কি বাইরে দৌড়াতে পারি?','আমার কি মাস্ক দরকার?','বাইরে যাওয়ার সেরা সময় কখন?','জানালা খুলব কি?','এটা কি আমার সন্তানের জন্য নিরাপদ?','বাতাসে কী দূষণ আছে?']
};
for(const list of Object.values(questions))Object.freeze(list);
return Object.freeze(questions);
});
