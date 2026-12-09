# NOTE — Git LFS removed (media as regular blobs)

| Campo      | Valor                   |
| :--------- | :---------------------- |
| Escrito em | `2026-12-09T17:25:00Z`  |
| Branch     | `recovery/select-stash` |

## Action

Operator directed: Git LFS is out of scope. Ran

`git lfs migrate export --include=media… --include-ref=refs/heads/recovery/select-stash`

so PNG media (banners + archive/stash) are normal Git blobs. `.gitattributes` no longer enables LFS filters.

## Consequence

History on this branch was rewritten (~21k commits in the migrate). Pushing to remotes that still have the pre-migrate tip requires **`--force-with-lease`** on that branch only (integration first). Public `main` is not force-updated by this note.

## Evidence (integration push)

| Campo                        | Valor                                                                             |
| :--------------------------- | :-------------------------------------------------------------------------------- |
| Tip                          | `120b9d0bc` (`chore(repo): remove Git LFS e adiciona orquestração Atomic Prompt`) |
| Remote                       | `integration` → `lgallindo/arclengthcontinuation-integration`                     |
| Branch                       | `recovery/select-stash`                                                           |
| Result                       | `+ 95d52a701...120b9d0bc` via `--force-with-lease` after `git fetch integration`  |
| `git lfs ls-files`           | empty                                                                             |
| `.gitattributes` LFS filters | none                                                                              |

GitHub warned that some regular blobs exceed 50 MB (`gui/.../model.onnx`, `media/explain.gif`). That is expected after de-LFS; LFS remains out of scope until an operator revisits storage policy.

Public `origin` (`lgallindo/arclengthcontinuation`) initially stayed on the
pre-migrate tip (LFS pointer for `media/github-readme.png` → blank image on
GitHub). After operator review of that mistake, `recovery/select-stash` was
updated with `--force-with-lease` so the branch serves the real PNG blob
(`3ec6fc7bd`+). Public **`main`** remains the cleared promote surface
(TWO-REPO-001).
