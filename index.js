const axios = require('axios');

// ==================== تنظیمات ====================
const TOKEN = '2128822641:VfJSNUpYH2HKqsvTylBIN23co6v2GoyDSy0';
const BALE_API = `https://tapi.bale.ai/bot${TOKEN}`;

// ==================== ارسال پیام ====================
async function sendMessage(chatId, text) {
    try {
        await axios.post(`${BALE_API}/sendMessage`, {
            chat_id: chatId,
            text
        });
    } catch (error) {
        console.error('❌ خطا در ارسال پیام:', error.message);
    }
}

// ==================== ارسال پیام با دکمه ====================
async function sendMessageWithKeyboard(chatId, text, buttons) {
    try {
        await axios.post(`${BALE_API}/sendMessage`, {
            chat_id: chatId,
            text,
            reply_markup: {
                inline_keyboard: buttons
            }
        });
    } catch (error) {
        console.error('❌ خطا در ارسال دکمه:', error.message);
    }
}

// ==================== تشخیص زبان ====================
function detectLanguage(text) {
    const persianRegex = /[\u0600-\u06FF]/;
    return persianRegex.test(text) ? 'fa' : 'en';
}

// ==================== ترجمه ====================
async function translateText(text, source, target) {
    try {
        const response = await axios.get(
            'https://api.mymemory.translated.net/get',
            {
                params: {
                    q: text,
                    langpair: `${source}|${target}`
                }
            }
        );

        return response.data.responseData?.translatedText || null;
    } catch (error) {
        console.error('❌ خطا در ترجمه:', error.message);
        return null;
    }
}

// ==================== دریافت آپدیت‌ها ====================
async function getUpdates(offset = 0) {
    try {
        const response = await axios.get(`${BALE_API}/getUpdates`, {
            params: { offset }
        });

        const updates = response.data.result || [];

        for (const update of updates) {

            // ==================== دکمه‌ها ====================
            if (update.callback_query) {
                const queryId = update.callback_query.id;
                const chatId = update.callback_query.message.chat.id;
                const data = update.callback_query.data;

                if (data === 'help') {
                    await sendMessage(
                        chatId,
                        '📖 راهنما:\n\n/en متن → ترجمه به انگلیسی\n/fa متن → ترجمه به فارسی\n\nیا فقط متن بفرست تا خودکار ترجمه شود.'
                    );
                }

                if (data === 'translate_en') {
                    await sendMessage(
                        chatId,
                        '🇬🇧 متن فارسی را ارسال کن.'
                    );
                }

                if (data === 'translate_fa') {
                    await sendMessage(
                        chatId,
                        '🇮🇷 متن انگلیسی را ارسال کن.'
                    );
                }

                if (data === 'detect') {
                    await sendMessage(
                        chatId,
                        '🔍 یک متن بفرست تا زبانش تشخیص داده شود.'
                    );
                }

                await axios.post(`${BALE_API}/answerCallbackQuery`, {
                    callback_query_id: queryId
                });

                offset = update.update_id + 1;
                continue;
            }

            // ==================== پیام متنی ====================
            if (!update.message?.text) {
                offset = update.update_id + 1;
                continue;
            }

            const chatId = update.message.chat.id;
            const text = update.message.text.trim();

            // ==================== استارت ====================
            if (text === '/start') {

                const buttons = [
                    [
                        {
                            text: '🇮🇷 ترجمه به فارسی',
                            callback_data: 'translate_fa'
                        }
                    ],[
                        {
                            text: '🇬🇧 ترجمه به انگلیسی',
                            callback_data: 'translate_en'
                        }
                    ],
                    [
                        {
                            text: '🔍 تشخیص زبان',
                            callback_data: 'detect'
                        }
                    ],
                    [
                        {
                            text: '📖 راهنما',
                            callback_data: 'help'
                        }
                    ]
                ];

                await sendMessageWithKeyboard(
                    chatId,
                    '🤖 به ربات مترجم خوش آمدی',
                    buttons
                );

                offset = update.update_id + 1;
                continue;
            }

            // ==================== /en ====================
            if (text.startsWith('/en ')) {

                const txt = text.slice(4).trim();

                if (!txt) {
                    await sendMessage(
                        chatId,
                        '❌ بعد از /en متن بنویس.'
                    );
                } else {

                    const translated =
                        await translateText(
                            txt,
                            'fa',
                            'en'
                        );

                    await sendMessage(
                        chatId,
                        `🇬🇧 ترجمه:\n${translated || 'خطا'}`
                    );
                }

                offset = update.update_id + 1;
                continue;
            }

            // ==================== /fa ====================
            if (text.startsWith('/fa ')) {

                const txt = text.slice(4).trim();

                if (!txt) {
                    await sendMessage(
                        chatId,
                        '❌ بعد از /fa متن بنویس.'
                    );
                } else {

                    const translated =
                        await translateText(
                            txt,
                            'en',
                            'fa'
                        );

                    await sendMessage(
                        chatId,
                        `🇮🇷 ترجمه:\n${translated || 'خطا'}`
                    );
                }

                offset = update.update_id + 1;
                continue;
            }

            // ==================== تشخیص و ترجمه خودکار ====================
            const source = detectLanguage(text);
            const target = source === 'fa' ? 'en' : 'fa';

            const translated = await translateText(
                text,
                source,
                target
            );

            await sendMessage(
                chatId,
                `${target === 'fa' ? '🇮🇷' : '🇬🇧'} ترجمه:\n${translated || 'خطا در ترجمه'}`
            );

            offset = update.update_id + 1;
        }

        setTimeout(() => getUpdates(offset), 2000);

    } catch (error) {
        console.error('❌ خطا:', error.message);
        setTimeout(() => getUpdates(offset), 5000);
    }
}

console.log('🤖 Bot Started...');
getUpdates();
