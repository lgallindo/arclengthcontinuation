# Modelo de mensagem de commit (pt_BR, longform)

Fonte de types/scopes: [`.commit/presets.yaml`](presets.yaml).
Grave o texto final em **`LATEST_COMMIT`**. Após auditoria PASS
(`git-commit-message-auditor`):

```bash
scripts/commit_from_latest.sh --i-authorize-commit
```

```text
<type>(<scope>): <frase completa em português, sem abreviações>

Motivação:
<por que>

Alterações:
- <o que>

Impacto:
<efeito observável>

Validação:
- <como provou>

Reversão:
- <como desfazer>
```
