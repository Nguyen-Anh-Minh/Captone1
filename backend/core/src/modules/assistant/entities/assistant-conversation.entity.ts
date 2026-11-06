import { Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('assistant_conversations')
export class AssistantConversation {
  @PrimaryColumn({ type: 'char', length: 36 }) id: string;
  @Column({ name: 'user_id', type: 'char', length: 36 }) userId: string;
  @Column({ type: 'varchar', length: 200 }) title: string;
  @CreateDateColumn({ name: 'created_at', type: 'datetime', precision: 3 }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'datetime', precision: 3 }) updatedAt: Date;
}
