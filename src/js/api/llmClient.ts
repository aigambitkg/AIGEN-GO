// ============================================================================
// LLM CLIENT (API Brücke für alle Agenten)
// ============================================================================

class LLMClient {
    /**
     * Sendet einen Prompt an die konfigurierte API und gibt den Text zurück.
     * @param {string} prompt - Der generierte Master-Prompt.
     * @param {object} apiConfig - Die spezifische API-Konfiguration des Agenten.
     * @returns {Promise<string>}
     */
    static async generateText(prompt, apiConfig) {
        if (!apiConfig) {
            // Fallback für den "Simulierten" Modus
            await new Promise(r => setTimeout(r, 1500));
            return "[Simuliert] Alles läuft nach Plan. Der Hund schläft.";
        }

        try {
            if (apiConfig.provider === 'gemini') {
                if (!apiConfig.apiKey) throw new Error("Kein API Key für Gemini hinterlegt.");
                // Nutzt das im Agenten konfigurierte Modell (Fallback auf flash)
                const model = apiConfig.model || 'gemini-2.5-flash';
                const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiConfig.apiKey}`;
                
                const response = await fetch(url, {
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
                });
                
                if (!response.ok) throw new Error(`Gemini API Fehler: HTTP ${response.status}`);
                const data = await response.json();
                return data.candidates?.[0]?.content?.parts?.[0]?.text || "Keine Antwort generiert.";

            } else if (apiConfig.provider === 'custom') {
                // Generische REST API (Perfekt für lokales Ollama, LM Studio etc.)
                const response = await fetch(apiConfig.url, {
                    method: 'POST', 
                    headers: { 'Content-Type': 'application/json' }, 
                    body: JSON.stringify({ 
                        model: apiConfig.model, 
                        prompt: prompt, 
                        stream: false // Für einfache Status-Abfragen ohne Stream
                    }) 
                });
                
                if (!response.ok) throw new Error(`Custom API Fehler: HTTP ${response.status}`);
                const data = await response.json();
                // Unterstützt Ollama Standard-Antwortformat
                return data.response || data.choices?.[0]?.text || "Keine Antwort generiert.";
            } else {
                throw new Error(`Unbekannter Provider: ${apiConfig.provider}`);
            }
        } catch (error) {
            console.error("LLMClient Error:", error);
            throw error;
        }
    }
}