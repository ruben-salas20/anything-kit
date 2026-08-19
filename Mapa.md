---
tipo: dashboard
---

## Toca repasar

```dataview
TABLE WITHOUT ID file.link AS "Nota", repaso AS "Vencía", estado
FROM -"_Plantillas"
WHERE repaso AND repaso <= date(today)
SORT repaso ASC
```

## Rutas activas

```dataview
TABLE WITHOUT ID file.link AS "Ruta", profundidad, fecha AS "Empecé"
FROM "Rutas" AND -"_Plantillas"
WHERE tipo = "ruta" AND estado = "activo"
SORT fecha DESC
```

## En pausa

```dataview
TABLE WITHOUT ID file.link AS "Ruta", fecha AS "Última vez"
FROM "Rutas" AND -"_Plantillas"
WHERE tipo = "ruta" AND estado = "pausado"
SORT fecha ASC
```

## Inbox sin procesar

```dataview
LIST
FROM "_Inbox"
SORT file.ctime DESC
```

## Últimas notas

```dataview
TABLE WITHOUT ID file.link AS "Nota", estado, profundidad, origen
FROM -"_Plantillas" AND -"_Inbox"
WHERE tipo = "nota"
SORT fecha DESC
LIMIT 15
```

## Fuentes pendientes

```dataview
TABLE WITHOUT ID file.link AS "Fuente", formato, autor
FROM "Fuentes"
WHERE estado = "pendiente"
SORT fecha DESC
```
