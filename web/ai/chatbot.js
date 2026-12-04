/**
 * HLcam Free Keyless Conversational & Vision AI Chatbot
 *
 * - Zero API keys required
 * - Full multi-turn conversation + Multimodal Vision (attach HLcam photos or gallery images!)
 * - Uses Native Android HttpURLConnection bridge first (zero WebView CORS restrictions)
 *   with automatic browser fetch() and GET endpoint failover.
 */
(function (global) {
  'use strict';

  const SYSTEM_PROMPT = [
    'You are HLcam AI, a friendly, sharp, knowledgeable assistant built into the HLcam Material You Android camera app.',
    'You can chat naturally about anything the user wants (daily topics, creative ideas, science, coding, travel, or photography), in the same language the user writes in (including English, Arabic, etc.).',
    'When the user asks about HLcam or attaches a photo, you also know HLcam inside-out: 360° Horizon Lock (AUTO Slow/Normal/Fast scanner, FAST whip mode, SMOOTH gimbal mode), 0.6x Ultrawide to 10x Telephoto optical zoom, Wetzlar (M-Authentic, M-Vibrant, M-Monochrom) & Nordic (HNCS Natural, Nordic Gold) presets, Video Servo Zoom Speed & Smoothness, and DIV2K RDN-ESRGAN Neural Photo Enhancement.'
  ].join(' ');

  class HLKeylessChatbot {
    constructor() {
      this.model = localStorage.getItem('hlcam_chat_model') || 'openai';
      this.history = []; // [{ role: 'user'|'assistant', text: string, imageDataUrl?: string, ts: number }]
      this.busy = false;
    }

    setModel(modelId) {
      this.model = modelId || 'openai';
      localStorage.setItem('hlcam_chat_model', this.model);
    }

    clearHistory() {
      this.history = [];
    }

    async _postJson(url, bodyObj) {
      const jsonStr = JSON.stringify(bodyObj);
      if (global.HLNative && typeof global.HLNative.httpPostJson === 'function') {
        const resText = await new Promise((resolve) => {
          setTimeout(() => {
            try {
              resolve(global.HLNative.httpPostJson(url, jsonStr));
            } catch (_) {
              resolve('');
            }
          }, 0);
        });
        if (resText && !resText.startsWith('__ERROR__:')) {
          return JSON.parse(resText);
        }
      }

      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 24000);
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: jsonStr,
          signal: ctrl.signal
        });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.json();
      } finally {
        clearTimeout(timer);
      }
    }

    async _getTextFallback(promptText) {
      const url = `https://text.pollinations.ai/${encodeURIComponent(promptText)}?model=${encodeURIComponent(this.model)}&system=${encodeURIComponent(SYSTEM_PROMPT)}`;
      if (global.HLNative && typeof global.HLNative.httpGetText === 'function') {
        const txt = await new Promise((resolve) => {
          setTimeout(() => {
            try {
              resolve(global.HLNative.httpGetText(url));
            } catch (_) {
              resolve('');
            }
          }, 0);
        });
        if (txt && !txt.startsWith('__ERROR__:')) return txt;
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      try {
        const resp = await fetch(url, { signal: ctrl.signal });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return await resp.text();
      } finally {
        clearTimeout(timer);
      }
    }

    async sendMessage(userText, optionalImageDataUrl = null) {
      const trimmed = String(userText || '').trim();
      if (!trimmed && !optionalImageDataUrl) {
        throw new Error('Empty message');
      }
      if (this.busy) {
        throw new Error('Still generating previous reply');
      }

      this.busy = true;
      const userEntry = {
        role: 'user',
        text: trimmed || 'Analyze this photo and tell me what stands out and how to make it even better.',
        imageDataUrl: optionalImageDataUrl || null,
        ts: Date.now()
      };
      this.history.push(userEntry);

      try {
        // Build last 10 turns of OpenAI-compatible message history
        const recent = this.history.slice(-10);
        const apiMessages = [{ role: 'system', content: SYSTEM_PROMPT }];

        for (const msg of recent) {
          if (msg.role === 'user' && msg.imageDataUrl) {
            apiMessages.push({
              role: 'user',
              content: [
                { type: 'text', text: msg.text },
                { type: 'image_url', image_url: { url: msg.imageDataUrl } }
              ]
            });
          } else {
            apiMessages.push({
              role: msg.role,
              content: msg.text
            });
          }
        }

        let replyText = '';
        try {
          const data = await this._postJson('https://text.pollinations.ai/openai', {
            model: this.model,
            messages: apiMessages,
            temperature: 0.7
          });
          replyText = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        } catch (_) {
          // Fallback to compact GET keyless endpoint
          const contextLines = recent.slice(-5).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`).join('\n');
          replyText = await this._getTextFallback(contextLines + '\nAssistant:');
        }

        if (!replyText || !String(replyText).trim()) {
          throw new Error('Empty AI response');
        }

        const cleanReply = String(replyText).trim();
        const botEntry = { role: 'assistant', text: cleanReply, ts: Date.now() };
        this.history.push(botEntry);
        return botEntry;
      } catch (err) {
        const offlineNote = {
          role: 'assistant',
          text: '⚠️ Could not reach the keyless cloud AI service right now — please check your internet connection and try again. (On-device DIV2K RDN-ESRGAN AI Photo Enhancement and 360° Horizon Lock remain 100% available offline!)',
          ts: Date.now(),
          isError: true
        };
        this.history.push(offlineNote);
        return offlineNote;
      } finally {
        this.busy = false;
      }
    }
  }

  global.HLChatbot = new HLKeylessChatbot();
})(window);
