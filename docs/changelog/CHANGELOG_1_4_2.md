## Release v1.4.1

### Resumo das alterações
- **Headers opt-in (`src/interfaces/IRequestOptions.ts`, `src/request.ts`)**:
  - Adicionadas as opções `includesDevicePlatform`, `showEACVersion` e `ngrokSkipBrowserWarning` em `IRequestOptions`.
  - Os headers `device-platform`, `eac-version` e `ngrok-skip-browser-warning` passaram a ser enviados apenas quando habilitados via options (com checagem case-insensitive).
  - Removido o header padrão `api-consumer` e unificado o preenchimento de `device-ip-address` e `device-type` em `initialHeaders`.
- **Versão (`package.json`, `package-lock.json`, `src/version.ts`)**:
  - Bump de versão para `1.4.1`.
- **Documentação**:
  - Renomeado `SECURITY_REPORT.md` para `SECURITY_REPORT_1.4.x.md`.