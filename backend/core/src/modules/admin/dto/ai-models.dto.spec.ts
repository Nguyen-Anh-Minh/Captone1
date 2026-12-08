import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateAiModelDto } from './ai-models.dto';

const base = { provider: 'Google', model: 'gemini-3.5-flash-lite', purpose: 'CV_HIGHLIGHTS' };
const errors = async (o: object) => (await validate(plainToInstance(CreateAiModelDto, o))).map((e) => e.property);

describe('CreateAiModelDto', () => {
  it('accepts the prompt version format the AI Service logs (D-01)', async () => {
    expect(await errors({ ...base, promptVersion: 'cv-highlights@2' })).toEqual([]);
    expect(await errors({ ...base, promptVersion: 'cv-parse-v3' })).toEqual([]);
  });

  it('still refuses a URL or free text in the names', async () => {
    expect(await errors({ ...base, model: 'http://x?key=abc' })).toContain('model');
    expect(await errors({ ...base, promptVersion: 'a b' })).toContain('promptVersion');
    expect(await errors({ ...base, provider: 'g@mail' })).toContain('provider');
  });
});
