const axios = require('axios');

/**
 * AI Service for Payment Predictions and Analysis
 * Uses OpenRouter API for intelligent payment verification
 */
class AIService {
    constructor() {
        this.apiKey = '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';
        this.baseUrl = 'https://openrouter.ai/api/v1';
        this.model = 'deepseek/deepseek-chat-v3.1:free';
    }

    /**
     * Analyze payment patterns and predict verification outcomes
     * @param {Array} paymentHistory - Array of payment data
     * @param {Object} currentPayment - Current payment to analyze
     * @returns {Object} AI analysis and predictions
     */
    async analyzePaymentPatterns(paymentHistory, currentPayment) {
        try {
            const prompt = this.buildAnalysisPrompt(paymentHistory, currentPayment);
            
            const response = await axios.post(`${this.baseUrl}/chat/completions`, {
                model: this.model,
                messages: [
                    {
                        role: "system",
                        content: "You are an expert payment analyst specializing in blockchain transaction verification. Analyze payment patterns and provide intelligent predictions about transaction success, fraud detection, and verification outcomes."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.3,
                max_tokens: 500
            }, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://zyncpay.com',
                    'X-Title': 'ZyncPay AI Verification'
                }
            });

            const aiResponse = response.data.choices[0].message.content;
            return this.parseAIResponse(aiResponse);
        } catch (error) {
            console.error('AI analysis error:', error);
            return this.getFallbackAnalysis();
        }
    }

    /**
     * Predict payment success probability
     * @param {Object} paymentData - Payment information
     * @returns {Object} Success probability and risk factors
     */
    async predictPaymentSuccess(paymentData) {
        try {
            const prompt = this.buildPredictionPrompt(paymentData);
            
            const response = await axios.post(`${this.baseUrl}/chat/completions`, {
                model: this.model,
                messages: [
                    {
                        role: "system",
                        content: "You are a blockchain payment expert. Analyze transaction data and predict the likelihood of successful payment completion. Consider factors like amount, currency, timing, and merchant patterns."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.2,
                max_tokens: 300
            }, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://zyncpay.com',
                    'X-Title': 'ZyncPay AI Predictions'
                }
            });

            const aiResponse = response.data.choices[0].message.content;
            return this.parsePredictionResponse(aiResponse);
        } catch (error) {
            console.error('AI prediction error:', error);
            return this.getFallbackPrediction();
        }
    }

    /**
     * Detect potential fraud or suspicious patterns
     * @param {Object} transactionData - Transaction to analyze
     * @returns {Object} Fraud risk assessment
     */
    async detectFraudRisk(transactionData) {
        try {
            const prompt = this.buildFraudDetectionPrompt(transactionData);
            
            const response = await axios.post(`${this.baseUrl}/chat/completions`, {
                model: this.model,
                messages: [
                    {
                        role: "system",
                        content: "You are a fraud detection specialist. Analyze transaction patterns to identify potential fraud indicators, suspicious behavior, and risk factors. Provide risk scores and recommendations."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.1,
                max_tokens: 400
            }, {
                headers: {
                    'Authorization': `Bearer ${this.apiKey}`,
                    'Content-Type': 'application/json',
                    'HTTP-Referer': 'https://zyncpay.com',
                    'X-Title': 'ZyncPay Fraud Detection'
                }
            });

            const aiResponse = response.data.choices[0].message.content;
            return this.parseFraudResponse(aiResponse);
        } catch (error) {
            console.error('AI fraud detection error:', error);
            return this.getFallbackFraudAssessment();
        }
    }

    buildAnalysisPrompt(paymentHistory, currentPayment) {
        return `
Analyze the following payment data and provide insights:

Payment History (last 10 transactions):
${JSON.stringify(paymentHistory.slice(-10), null, 2)}

Current Payment:
${JSON.stringify(currentPayment, null, 2)}

Please provide:
1. Success probability (0-100%)
2. Risk factors identified
3. Verification recommendations
4. Pattern analysis
5. Confidence level

Format your response as JSON with these fields: successProbability, riskFactors, recommendations, patternAnalysis, confidenceLevel
        `;
    }

    buildPredictionPrompt(paymentData) {
        return `
Predict the success probability for this payment:

Payment Data:
- Amount: ${paymentData.amount} ${paymentData.currency}
- Merchant: ${paymentData.merchantId}
- Time: ${new Date(paymentData.createdAt).toISOString()}
- Status: ${paymentData.status}

Consider:
- Amount patterns
- Currency stability
- Timing factors
- Merchant reputation

Provide a JSON response with: successProbability, riskLevel, keyFactors, recommendation
        `;
    }

    buildFraudDetectionPrompt(transactionData) {
        return `
Analyze this transaction for fraud indicators:

Transaction:
- Amount: ${transactionData.amount} ${transactionData.currency}
- Merchant: ${transactionData.merchantId}
- Created: ${new Date(transactionData.createdAt).toISOString()}
- Recipient: ${transactionData.recipientAddress}

Provide fraud risk assessment with:
- Risk score (0-100)
- Fraud indicators
- Recommendations
- Confidence level

Format as JSON: riskScore, fraudIndicators, recommendations, confidence
        `;
    }

    parseAIResponse(response) {
        try {
            // Try to extract JSON from the response
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error parsing AI response:', error);
        }
        
        // Fallback parsing
        return {
            successProbability: this.extractNumber(response, 'success probability') || 75,
            riskFactors: this.extractList(response, 'risk factors') || ['Standard transaction'],
            recommendations: this.extractList(response, 'recommendations') || ['Monitor transaction'],
            patternAnalysis: this.extractText(response, 'pattern analysis') || 'Normal payment pattern',
            confidenceLevel: this.extractNumber(response, 'confidence') || 80
        };
    }

    parsePredictionResponse(response) {
        try {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error parsing prediction response:', error);
        }
        
        return {
            successProbability: this.extractNumber(response, 'success probability') || 80,
            riskLevel: this.extractText(response, 'risk level') || 'Low',
            keyFactors: this.extractList(response, 'factors') || ['Standard payment'],
            recommendation: this.extractText(response, 'recommendation') || 'Proceed with verification'
        };
    }

    parseFraudResponse(response) {
        try {
            const jsonMatch = response.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[0]);
            }
        } catch (error) {
            console.error('Error parsing fraud response:', error);
        }
        
        return {
            riskScore: this.extractNumber(response, 'risk score') || 15,
            fraudIndicators: this.extractList(response, 'fraud indicators') || ['None detected'],
            recommendations: this.extractList(response, 'recommendations') || ['Standard verification'],
            confidence: this.extractNumber(response, 'confidence') || 85
        };
    }

    extractNumber(text, keyword) {
        const regex = new RegExp(`${keyword}[\\s:]*([0-9]+)`, 'i');
        const match = text.match(regex);
        return match ? parseInt(match[1]) : null;
    }

    extractList(text, keyword) {
        const regex = new RegExp(`${keyword}[\\s:]*([^\\n]+)`, 'i');
        const match = text.match(regex);
        return match ? match[1].split(',').map(item => item.trim()) : null;
    }

    extractText(text, keyword) {
        const regex = new RegExp(`${keyword}[\\s:]*([^\\n]+)`, 'i');
        const match = text.match(regex);
        return match ? match[1].trim() : null;
    }

    getFallbackAnalysis() {
        return {
            successProbability: 75,
            riskFactors: ['Standard transaction risk'],
            recommendations: ['Proceed with standard verification'],
            patternAnalysis: 'Normal payment pattern detected',
            confidenceLevel: 70
        };
    }

    getFallbackPrediction() {
        return {
            successProbability: 80,
            riskLevel: 'Low',
            keyFactors: ['Standard payment amount', 'Regular merchant'],
            recommendation: 'Proceed with verification'
        };
    }

    getFallbackFraudAssessment() {
        return {
            riskScore: 10,
            fraudIndicators: ['None detected'],
            recommendations: ['Standard verification process'],
            confidence: 75
        };
    }
}

module.exports = AIService;
