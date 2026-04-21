import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';

interface CommandInterfaceProps {
  agentId: string;
}

const DIRECTIVES = [
  'Query flight status',
  'Force re-calculate crew legality',
  'Issue ground delay advisory',
  'Audit recently processed NOTAMs',
  'Request technical status update'
];

export const CommandInterface: React.FC<CommandInterfaceProps> = ({ agentId }) => {
  const [text, setText] = useState('');
  const qc = useQueryClient();

  const commandMutation = useMutation({
    mutationFn: (commandText: string) => 
      fetch(`/agents/v1/agents/${agentId}/command`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: commandText })
      }).then(r => r.json()),
    onSuccess: () => {
      setText('');
      qc.invalidateQueries({ queryKey: ['agent-activity', agentId] });
    }
  });

  const handleDirectiveSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value) {
      setText(prev => (prev ? `${prev}\n${e.target.value}` : e.target.value));
      e.target.value = '';
    }
  };

  return (
    <div className="command-input-container">
      <div className="panel-section-title">Structured Directive</div>
      <select className="form-select" onChange={handleDirectiveSelect} defaultValue="">
        <option value="" disabled>Select a directive...</option>
        {DIRECTIVES.map(d => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>

      <div className="panel-section-title">Free-text Query</div>
      <textarea 
        className="command-textarea" 
        placeholder="Enter natural language command..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      
      <button 
        className="btn btn-primary"
        style={{ width: '100%' }}
        disabled={!text.trim() || commandMutation.isPending}
        onClick={() => commandMutation.mutate(text)}
      >
        {commandMutation.isPending ? 'Sending...' : 'Send Command'}
      </button>
      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '8px' }}>
        Commands are processed by the agent's LLM engine and results appear in the activity log.
      </p>
    </div>
  );
};
