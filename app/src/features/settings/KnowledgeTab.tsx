import { useSettings, useUpdateSettings } from '@/api/settings'
import { Plus, X } from 'lucide-react'
import { useState } from 'react'
import { SectionCard } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useT } from '@/i18n'
import { NumberSetting, SettingRow } from './parts'

/** A similarity score. Typed as text, so "0." and "" can be typed; only a value between 0 and 1 is saved. */
function ScoreSetting({ label, hint, invalid, value, onSave }: { label: string; hint: string; invalid: string; value: number | null; onSave: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const ok = text === null || (Number(text) > 0 && Number(text) < 1)
  return (
    <>
      <SettingRow label={label} hint={hint}>
        <Input
          type="number"
          min={0.01}
          max={0.99}
          step={0.01}
          className="w-28"
          aria-label={label}
          aria-invalid={!ok}
          value={text ?? String(value)}
          onChange={(e) => {
            setText(e.target.value)
            const v = Number(e.target.value)
            if (e.target.value.trim() && v > 0 && v < 1) onSave(v)
          }}
          onBlur={() => setText(null)}
        />
      </SettingRow>
      {!ok && <p className="mt-2 text-xs text-destructive">{invalid}</p>}
    </>
  )
}

export function KnowledgeTab() {
  const settings = useSettings()
  const update = useUpdateSettings()
  const t = useT()
  const k = t.settings.knowledge
  const [word, setWord] = useState('')

  const addWord = () => {
    const w = word.trim()
    if (w && !settings.personalDictionary.includes(w)) update({ personalDictionary: [...settings.personalDictionary, w] })
    setWord('')
  }

  return (
    <div className="space-y-6">
      <SectionCard title={k.limitsTitle} description={k.limitsDescription}>
        <div className="divide-y">
          <SettingRow label={k.wordWarning} hint={k.wordWarningHint}>
            <NumberSetting label={k.wordWarning} value={settings.wordWarningThreshold} min={1} max={10000000} onSave={(n) => update({ wordWarningThreshold: n })} />
            <span className="text-sm text-muted-foreground">{k.words}</span>
          </SettingRow>
          <SettingRow label={k.largeFile} hint={k.largeFileHint}>
            <NumberSetting label={k.largeFile} value={settings.largeFileWarningMB} min={1} max={1000000} onSave={(n) => update({ largeFileWarningMB: n })} />
            <span className="text-sm text-muted-foreground">{k.mb}</span>
          </SettingRow>
        </div>
      </SectionCard>

      <SectionCard title={k.duplicatesTitle} description={k.duplicatesDescription}>
        <ScoreSetting label={k.sameTopic} hint={k.sameTopicHint} invalid={k.scoreInvalid} value={settings.duplicateScore} onSave={(v) => update({ duplicateScore: v })} />
        <ScoreSetting label={k.sameTask} hint={k.sameTaskHint} invalid={k.scoreInvalid} value={settings.taskDuplicateScore} onSave={(v) => update({ taskDuplicateScore: v })} />
        <SettingRow label={k.atOnce} hint={k.atOnceHint}>
          <NumberSetting label={k.atOnce} value={settings.checksAtOnce} min={1} max={20} onSave={(n) => update({ checksAtOnce: n })} />
        </SettingRow>
      </SectionCard>

      <SectionCard title={k.spellingTitle} description={k.spellingDescription}>
        <div className="divide-y">
          <SettingRow label={k.spellcheck} hint={k.spellcheckHint}>
            <Switch checked={settings.spellcheck} onCheckedChange={(v) => update({ spellcheck: v })} />
          </SettingRow>
          <SettingRow label={k.grammar} hint={k.grammarHint}>
            <Switch checked={settings.grammar} onCheckedChange={(v) => update({ grammar: v })} />
          </SettingRow>
        </div>
      </SectionCard>

      {/* FR-KN-ED-8: personal dictionary */}
      <SectionCard title={k.dictionaryTitle} description={k.dictionaryDescription}>
        <div className="flex flex-wrap gap-2">
          {settings.personalDictionary.map((w) => (
            <span key={w} className="inline-flex items-center gap-1 rounded-full bg-tint-blue py-1 pr-1.5 pl-3 text-sm font-medium text-tint-blue-fg">
              {w}
              <button
                aria-label={k.removeWord(w)}
                className="rounded-full p-0.5 hover:bg-foreground/10"
                onClick={() => update({ personalDictionary: settings.personalDictionary.filter((x) => x !== w) })}
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          {settings.personalDictionary.length === 0 && <p className="text-sm text-muted-foreground">{k.noWords}</p>}
        </div>
        <form
          className="mt-4 flex max-w-sm gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            addWord()
          }}
        >
          <Input value={word} onChange={(e) => setWord(e.target.value)} placeholder={k.addWord} />
          <Button type="submit" variant="outline" disabled={!word.trim()}>
            <Plus /> {t.common.add}
          </Button>
        </form>
      </SectionCard>
    </div>
  )
}
