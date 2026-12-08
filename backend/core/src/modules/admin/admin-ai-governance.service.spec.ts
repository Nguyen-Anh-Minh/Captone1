import { ConflictException } from '@nestjs/common';
import { AdminAiGovernanceService } from './admin-ai-governance.service';

describe('AdminAiGovernanceService (TC-AI-08, TC-JB-11)', () => {
  const actor = { id: 'admin-1', role: 'ADMIN' };
  const dto = { provider: 'Google', model: 'gemini-2.0-flash', modelVersion: '001', promptVersion: 'cv-parse-v3', purpose: 'CV_PARSE' as const };

  function make(queryResults: unknown[]) {
    const em = { query: jest.fn().mockResolvedValue({ insertId: 7 }) };
    const ds = {
      query: jest.fn().mockImplementation(() => Promise.resolve(queryResults.shift() ?? [])),
      transaction: jest.fn().mockImplementation((fn: (e: typeof em) => unknown) => fn(em)),
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    return { svc: new AdminAiGovernanceService(ds as never, audit as never), ds, em, audit };
  }

  it('registers a new combination and audits it', async () => {
    const { svc, audit, em } = make([[]]);
    await expect(svc.createModel(actor, dto)).resolves.toEqual({ id: 7 });
    expect(em.query.mock.calls[0][1].slice(0, 4)).toEqual(['Google', 'gemini-2.0-flash', '001', 'cv-parse-v3']);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'AI_MODEL_REGISTER', targetType: 'AI_MODEL' }), em);
  });

  it('refuses the same combination twice with 409', async () => {
    const { svc, audit } = make([[{ id: 1 }]]);
    await expect(svc.createModel(actor, dto)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('flags running models that are not registered', async () => {
    const { svc } = make([
      [{ id: 1, model: 'gemini-2.0-flash', promptVersion: '', status: 'ACTIVE' }],
      [{ providerModel: 'gemini-2.0-flash-001', requestType: 'CV_HIGHLIGHTS', calls: '12' }, { providerModel: 'qwen2.5:7b', requestType: 'ASSISTANT_CHAT', calls: '3' }],
    ]);
    const out = await svc.listModels();
    expect(out.running.map((r) => [r.providerModel, r.registered, r.calls])).toEqual([
      ['gemini-2.0-flash-001', true, 12], ['qwen2.5:7b', false, 3],
    ]);
  });

  it('counts feedback per rating with zeros for missing ones', async () => {
    const { svc } = make([[{ rating: 'TOO_HIGH', c: '2' }], []]);
    expect((await svc.matchFeedback(30)).counts).toEqual({ TOO_HIGH: 2, ABOUT_RIGHT: 0, TOO_LOW: 0 });
  });

  it('matches the prompt version when the registration has one (D-01)', async () => {
    const { svc } = make([
      [{ id: 2, model: 'gemini-3.5-flash-lite', promptVersion: 'cv-highlights@2', status: 'ACTIVE' }],
      [{ providerModel: 'gemini-3.5-flash-lite|cv-highlights@2', requestType: 'CV_HIGHLIGHTS', calls: '27' },
       { providerModel: 'gemini-3.5-flash-lite|learning-plan@2', requestType: 'LEARNING_PLAN', calls: '3' }],
    ]);
    expect((await svc.listModels()).running.map((r) => r.registered)).toEqual([true, false]);
  });
});

