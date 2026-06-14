import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY || '';

const isConfigured = !!apiKey;

function getGeminiClient() {
  if (!isConfigured) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({ apiKey });
}

export interface DocumentAnalysisResult {
  ocr_text: string;
  category: 'invoice' | 'receipt' | 'contract' | 'id_card' | 'medical' | 'personal' | 'other';
  metadata: {
    date: string | null;
    amount: number | null;
    tags: string[];
  };
}

/**
 * Uses Gemini 2.5 Flash to perform OCR and classify a document from a buffer.
 */
export async function analyzeDocument(
  fileBuffer: Buffer,
  mimeType: string
): Promise<DocumentAnalysisResult> {
  const ai = getGeminiClient();

  // Convert buffer to base64
  const base64Data = fileBuffer.toString('base64');

  const prompt = `Analyze this document scan or image. Perform OCR to extract all readable text.
Then, classify the document into one of the allowed categories:
- 'invoice' (bills, payment requests)
- 'receipt' (proof of purchase/payment)
- 'contract' (agreements, legal documents)
- 'id_card' (passports, driver's licenses, personal IDs)
- 'medical' (prescriptions, lab tests, health records)
- 'personal' (general personal letters, household documents)
- 'other' (anything that doesn't fit the above)

Also extract the following metadata:
- Date of document (in YYYY-MM-DD format if found, otherwise null)
- Total amount/cost (number, e.g. 45.99, if found, otherwise null)
- Tags (array of strings, e.g., ["taxes", "software", "travel", "utility", "insurance"])

Return ONLY a JSON object matching this schema:
{
  "ocr_text": "string (exact full text content extracted via OCR)",
  "category": "string (one of: 'invoice', 'receipt', 'contract', 'id_card', 'medical', 'personal', 'other')",
  "metadata": {
    "date": "string or null",
    "amount": "number or null",
    "tags": ["string"]
  }
}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType,
          },
        },
        prompt,
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            ocr_text: { type: 'STRING' },
            category: {
              type: 'STRING',
              enum: ['invoice', 'receipt', 'contract', 'id_card', 'medical', 'personal', 'other'],
            },
            metadata: {
              type: 'OBJECT',
              properties: {
                date: { type: 'STRING' },
                amount: { type: 'NUMBER' },
                tags: {
                  type: 'ARRAY',
                  items: { type: 'STRING' },
                },
              },
              required: ['date', 'amount', 'tags'],
            },
          },
          required: ['ocr_text', 'category', 'metadata'],
        },
      },
    });

    const text = response.text;
    if (!text) {
      throw new Error('Gemini returned an empty response');
    }

    return JSON.parse(text) as DocumentAnalysisResult;
  } catch (error) {
    console.error('Error analyzing document with Gemini:', error);
    // Fallback in case of failure or model error
    return {
      ocr_text: 'Error performing OCR on document.',
      category: 'other',
      metadata: {
        date: null,
        amount: null,
        tags: [],
      },
    };
  }
}
