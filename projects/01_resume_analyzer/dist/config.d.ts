import OpenAI from "openai";
declare const client: OpenAI;
export type Message = {
    role: 'user' | 'assistant' | 'system' | 'developer';
    content: string;
};
export default client;
//# sourceMappingURL=config.d.ts.map