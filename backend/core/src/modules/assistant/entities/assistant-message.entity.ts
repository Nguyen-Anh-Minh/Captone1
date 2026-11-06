import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export type AssistantMessageRole = 'USER' | 'ASSISTANT';

@Entity('assistant_messages')
export class AssistantMessage {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' }) id: string;
  @Column({ name: 'conversation_id', type: 'char', length: 36 }) conversationId: string;
  @Column({ type: 'varchar', length: 10 }) role: AssistantMessageRole;
  @Column({ type: 'text' }) content: string;
  @Column({ name: 'provider_model', type: 'varchar', length: 80, nullable: true }) providerModel: string | null;
  @Column({ name: 'tokens_in', type: 'int', nullable: true }) tokensIn: number | null;
  @Column({ name: 'tokens_out', type: 'int', nullable: true }) tokensOut: number | null;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
}
