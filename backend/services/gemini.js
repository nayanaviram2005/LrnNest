const { GoogleGenerativeAI } = require('@google/generative-ai');

// "gemini-flash-latest" follows Google's current Flash model; override with GEMINI_MODEL.
const getModel = () => {
  if (!process.env.GEMINI_API_KEY) throw new Error('Gemini API key not configured');
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  return client.getGenerativeModel({ model: process.env.GEMINI_MODEL || 'gemini-flash-latest' });
};

const generateText = async (prompt) => (await getModel().generateContent(prompt)).response.text();

const generateJSON = async (prompt) => {
  const text = await generateText(prompt);
  const match = text.match(/[\[{][\s\S]*[\]}]/);
  if (!match) throw new Error('AI did not return JSON');
  return JSON.parse(match[0]);
};

module.exports = { getModel, generateText, generateJSON };
