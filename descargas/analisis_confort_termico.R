# =====================================================================
#  CONFORT TÉRMICO Y RENDIMIENTO ACADÉMICO EN LA UNALM
#  Trabajo final - Estadística Aplicada
# =====================================================================
#  ¿Qué hace este script?
#   PARTE A. Lee la encuesta y describe a los encuestados.
#   PARTE B. ANÁLISIS DE CLÚSTER (técnica principal del trabajo):
#            agrupa a los estudiantes que respondieron de forma parecida.
#   PARTE C. Pruebas vistas en el curso que respaldan la propuesta:
#            - Correlación de Spearman (Semana 11)
#            - Kruskal-Wallis (Semana 10)
#            - Chi-cuadrado de bondad de ajuste (Semana 2)
#   PARTE D. Gráficos (se guardan en la carpeta /graficos).
#
#  Cómo usarlo: en RStudio, fijar como carpeta de trabajo
#  "Trabajo_Confort_Termico_UNALM" (Session > Set Working Directory)
#  y ejecutar todo con Ctrl + Shift + Enter.
# ---------------------------------------------------------------------

# Paquetes (instalar solo la primera vez):
# install.packages(c("readxl", "cluster"))
library(readxl)    # para leer el Excel que descargamos de Google Forms
library(cluster)   # para calcular la silueta de los grupos

dir.create("graficos", showWarnings = FALSE)
dir.create("salidas",  showWarnings = FALSE)

# Colores de los gráficos: un color fijo para cada perfil
col_pf  <- c("Críticos" = "#f47230", "Afectados moderados" = "#257de0",
             "Poco afectados" = "#00b894")
col_lik <- c("#c4561f", "#f2a27a", "#c9c9c9", "#8fb9ec", "#1f5fae")   # respuestas 1 a 5

# Función para imprimir títulos ordenados en la salida
titulo <- function(x) cat("\n\n", strrep("=", 70), "\n ", x, "\n", strrep("=", 70), "\n", sep = "")


# #####################################################################
#  PARTE A. LECTURA Y DESCRIPCIÓN DE LOS DATOS
# #####################################################################

# A.1 Leemos el Excel con las 54 respuestas
datos <- as.data.frame(read_excel("datos/Respuestas_encuesta.xlsx"))

# Quitamos la fecha y el correo: no sirven para el análisis y el correo
# es un dato personal que debemos proteger.
datos <- datos[, -c(1, 2)]

# Ponemos nombres cortos a las columnas (en el mismo orden del formulario)
names(datos) <- c("genero", "edad", "facultad", "ciclo", "turno",
                  "horas_salon", "freq_lab", "estado_ventilacion",
                  "dif_laboratorio", "P10_calor", "P11_bochorno",
                  "P12_malestar", "P13_concentracion", "P14_sol_caminos",
                  "P15_apoyo_aire", "P16_eco", "P17_prioridad")

# A.2 Acortamos las respuestas largas para que entren en tablas y gráficos
datos$turno_c <- factor(sub(" .*", "", datos$turno),
                        levels = c("Mañana", "Tarde", "Turno", "Noche"),
                        labels = c("Mañana", "Tarde", "Partido", "Noche"))
datos$horas_c <- factor(datos$horas_salon,
                        levels = c("1 a 2 horas", "3 a 4 horas", "Más de 4 horas"))
datos$vent_c <- factor(datos$estado_ventilacion,
  levels = c("Tiene ventiladores, pero están malogrados o son insuficientes para el tamaño del aula",
             "Tiene ventiladores, pero botan aire caliente (no refrescan)",
             "No tiene ningún equipo (solo ventanas)",
             "Tiene aire acondicionado, pero está malogrado o apagado",
             "Tiene aire acondicionado o ventilación recién reparada/operativa"),
  labels = c("Ventiladores malogrados/insuf.", "Ventiladores botan aire caliente",
             "Sin equipo (solo ventanas)", "Aire acond. malogrado/apagado",
             "Ventilación operativa"))
datos$prio_c <- factor(datos$P17_prioridad,
  levels = c("Instalar aire acondicionado en las aulas regulares con mayor concentración de calor",
             "Reparar y dar mantenimiento urgente a los equipos de aire acondicionado y ventiladores ya existentes",
             "Colocar aislante térmico en los techos de 1 piso y extractores (para que los ventiladores no recirculen aire caliente)",
             "Reprogramar los cursos teóricos más pesados fuera del horario pico de calor (12:00 m. – 4:00 p. m.)",
             "Colocar techos ligeros o sombra (pérgolas/mallas) en los caminos entre módulos"),
  labels = c("Instalar aire acond.", "Reparar equipos existentes",
             "Aislante térmico + extractores", "Reprogramar cursos",
             "Sombra en caminos"))

# A.3 Variables que usaremos para formar los grupos (preguntas 10 a 16,
#     todas en escala de 1 = nada a 5 = muchísimo)
vars <- c("P10_calor", "P11_bochorno", "P12_malestar", "P13_concentracion",
          "P14_sol_caminos", "P15_apoyo_aire", "P16_eco")
etiq <- c("Calor en aula", "Bochorno encerrado", "Malestar físico",
          "Afecta concentración", "Sol entre módulos", "Apoyo a aire acond.",
          "Prioriza eco")
X <- datos[, vars]
cat("Respuestas vacías en las preguntas 10 a 16:", sum(is.na(X)), "\n")

# Índice de afectación = promedio de las preguntas 10 a 14
# (resume en un solo número cuánto le afecta el calor a cada estudiante)
datos$indice <- rowMeans(X[, 1:5])

# A.4 Descripción de los encuestados
titulo("A. DESCRIPCIÓN DE LOS ENCUESTADOS")
pct <- function(x) round(100 * prop.table(table(x)), 1)    # porcentajes
cat("Número de encuestados: n =", nrow(datos), "\n\nGénero (%):\n"); print(pct(datos$genero))
cat("\nEdad:\n");  print(summary(datos$edad))
cat("\nCiclo:\n"); print(summary(datos$ciclo))
cat("\nFacultad:\n"); print(sort(table(datos$facultad), decreasing = TRUE))
cat("\nTurno con más clases (%):\n"); print(pct(datos$turno_c))
cat("\nHoras seguidas en un mismo salón (%):\n"); print(pct(datos$horas_c))
cat("\nEstado de la ventilación del aula más calurosa:\n")
print(cbind(n = table(datos$vent_c), porcentaje = pct(datos$vent_c)))
cat("\n% con ventilación que NO funciona bien:",
    round(100 * mean(datos$vent_c != "Ventilación operativa"), 1), "%\n")

titulo("A.5 RESUMEN DE LAS PREGUNTAS 10 A 16 (escala 1-5)")
# "Pct_4y5" = porcentaje que respondió 4 o 5, es decir, que se siente
# muy afectado o que está muy de acuerdo.
resumen <- data.frame(Media   = round(colMeans(X), 2),
                      Mediana = apply(X, 2, median),
                      Pct_4y5 = round(100 * colMeans(X >= 4), 1))
rownames(resumen) <- etiq
print(resumen)


# #####################################################################
#  PARTE B. ANÁLISIS DE CLÚSTER
# #####################################################################
# Idea: juntar en un mismo grupo a los estudiantes que respondieron
# parecido, y separar a los que respondieron distinto.

# B.1 Estandarizamos las respuestas (las pasamos a puntajes z).
#     Así todas las preguntas pesan lo mismo al calcular distancias.
Z <- scale(X)

# B.2 Distancia euclidiana: mide qué tan diferentes son las respuestas
#     de cada par de estudiantes (0 = respondieron exactamente igual).
D <- dist(Z, method = "euclidean")

# B.3 Clúster jerárquico con el método de Ward: va uniendo a los
#     estudiantes más parecidos hasta formar un solo grupo. El resultado
#     se ve en el dendrograma (gráfico 01).
hc <- hclust(D, method = "ward.D2")

# B.4 ¿Cuántos grupos formar? Usamos dos criterios:
#   - Codo: la suma de cuadrados dentro de los grupos (SCW) baja al
#     agregar grupos; nos quedamos donde deja de bajar mucho.
#   - Silueta: mide qué tan bien ubicado está cada estudiante en su grupo
#     (de -1 a 1; mientras más alto, mejor).
titulo("B.4 ¿CUÁNTOS GRUPOS? (codo y silueta)")
scw <- function(g) sum(sapply(unique(g), function(j)
  sum(scale(Z[g == j, , drop = FALSE], scale = FALSE)^2)))
k_val <- 1:6
wss_k <- sapply(k_val, function(k) scw(cutree(hc, k)))
sil_k <- c(NA, sapply(2:6, function(k) mean(silhouette(cutree(hc, k), D)[, 3])))
print(data.frame(k = k_val, SCW = round(wss_k, 1),
                 Baja_pct = c(NA, round(-100 * diff(wss_k) / head(wss_k, -1), 1)),
                 Silueta = round(sil_k, 3)))
cat("Decisión: k = 3. Hasta 3 grupos la SCW baja bastante (27.8 % y 15 %);\n",
    "después baja poco. Con 2 grupos solo se separa a los 'muy afectados' del\n",
    "resto; con 3 aparece además un grupo poco afectado, útil para decidir.\n")
k <- 3
cl_ward <- cutree(hc, k)

# B.5 Afinamos los grupos con k-means, usando como punto de partida los
#     centros de los grupos de Ward. K-means revisa si algún estudiante
#     queda más cerca del centro de otro grupo y, si es así, lo cambia.
titulo("B.5 AJUSTE CON K-MEANS")
centros_ward <- aggregate(Z, by = list(cl_ward), FUN = mean)[, -1]
km <- kmeans(Z, centers = as.matrix(centros_ward))
cat("Estudiantes que cambiaron de grupo:", sum(cl_ward != km$cluster), "de", nrow(datos), "\n")
print(table(Ward = cl_ward, Kmeans = km$cluster))

# B.6 Ponemos nombre a cada grupo según su promedio de afectación:
#     el más alto = "Críticos", el del medio = "Afectados moderados"
#     y el más bajo = "Poco afectados".
orden <- order(tapply(datos$indice, km$cluster, mean), decreasing = TRUE)
nombres <- c("Críticos", "Afectados moderados", "Poco afectados")
datos$perfil <- factor(nombres[match(km$cluster, orden)], levels = nombres)
titulo("B.6 TAMAÑO DE CADA PERFIL")
print(cbind(n = table(datos$perfil), porcentaje = pct(datos$perfil)))

# B.7 Calidad de los grupos: silueta promedio
sil <- silhouette(as.integer(datos$perfil), D)
cat("\nSilueta promedio total:", round(mean(sil[, 3]), 2), "\n")
print(round(tapply(sil[, 3], datos$perfil, mean), 2))
cat("Estudiantes con silueta negativa (posiblemente mal ubicados):", sum(sil[, 3] < 0), "\n")

# B.8 ¿Cómo es cada grupo? Promedio y % de respuestas 4-5 en cada pregunta
titulo("B.8 PERFIL DE CADA GRUPO")
cat("Promedios (escala 1-5):\n")
med <- t(round(aggregate(X, list(datos$perfil), mean)[, -1], 2))
rownames(med) <- etiq; colnames(med) <- nombres
print(cbind(med, Total = round(colMeans(X), 2)))
cat("\n% que respondió 4 o 5:\n")
top2 <- t(round(100 * aggregate(X >= 4, list(datos$perfil), mean)[, -1], 0))
rownames(top2) <- etiq; colnames(top2) <- nombres
print(top2)
cat("\nÍndice de afectación promedio:\n")
print(round(tapply(datos$indice, datos$perfil, mean), 2))

# B.9 Características de cada grupo (preguntas que NO usamos para formar
#     los grupos): nos dicen dónde y cómo estudian
titulo("B.9 CARACTERÍSTICAS DE CADA GRUPO (% dentro de cada perfil)")
por_perfil <- function(v, nombre) {
  cat("\n--", nombre, "--\n"); print(round(100 * prop.table(table(datos$perfil, v), 1), 0))
}
por_perfil(datos$vent_c,  "Estado de la ventilación")
por_perfil(datos$horas_c, "Horas seguidas en el mismo salón")
por_perfil(datos$turno_c, "Turno")
por_perfil(datos$prio_c,  "Acción prioritaria que eligieron")


# #####################################################################
#  PARTE C. PRUEBAS DEL CURSO QUE RESPALDAN LA PROPUESTA
# #####################################################################

# C.1 CORRELACIÓN DE SPEARMAN (Semana 11)
#  ¿A más calor, más se afecta la concentración (rendimiento)?
#  Usamos Spearman porque las respuestas son ordinales (escala 1-5).
#  H0: no hay correlación (rho = 0)   H1: sí hay correlación
titulo("C.1 SPEARMAN: CALOR (P10) vs. CONCENTRACIÓN (P13)")
print(cor.test(datos$P10_calor, datos$P13_concentracion, method = "spearman", exact = FALSE))
cat("Matriz de correlaciones de Spearman entre todas las preguntas:\n")
print(round(cor(X, method = "spearman"), 2))

# C.2 KRUSKAL-WALLIS (Semana 10)
#  a) ¿Los 3 perfiles son realmente distintos en su nivel de afectación?
#  H0: los 3 perfiles tienen la misma afectación  H1: al menos uno difiere
titulo("C.2a KRUSKAL-WALLIS: ÍNDICE DE AFECTACIÓN SEGÚN PERFIL")
print(kruskal.test(indice ~ perfil, data = datos))
#  b) ¿El calor afecta más en algún turno? Si fuera así, bastaría con
#     cambiar horarios. H0: la afectación es igual en todos los turnos
titulo("C.2b KRUSKAL-WALLIS: ÍNDICE DE AFECTACIÓN SEGÚN TURNO")
print(aggregate(indice ~ turno_c, data = datos,
                FUN = function(x) c(n = length(x), media = round(mean(x), 2))))
print(kruskal.test(indice ~ turno_c, data = datos))

# C.3 CHI-CUADRADO DE BONDAD DE AJUSTE (Semana 2)
#  ¿Todas las acciones de mejora son igual de preferidas?
#  H0: cada acción tiene la misma probabilidad (1/5 = 20 %)
titulo("C.3 CHI-CUADRADO: ¿HAY UNA ACCIÓN PREFERIDA? (P17)")
obs <- table(datos$prio_c)
print(cbind(Observado = obs, Esperado = nrow(datos) / 5, Porcentaje = pct(datos$prio_c)))
print(chisq.test(obs, p = rep(1/5, 5)))


# #####################################################################
#  PARTE D. GRÁFICOS
# #####################################################################
png_ <- function(f, w = 1800, h = 1200) png(file.path("graficos", f), width = w, height = h, res = 220)
cols <- col_pf[levels(datos$perfil)]

# 01 Dendrograma con los 3 grupos marcados
png_("01_dendrograma.png", 2000, 1200)
par(mar = c(1, 4, 3, 1))
plot(hc, labels = FALSE, hang = -1, main = "Dendrograma (método de Ward)",
     xlab = "", sub = "", ylab = "Distancia de unión", cex.main = 1)
may <- sapply(unique(cl_ward[hc$order]), function(g) names(which.max(table(datos$perfil[cl_ward == g]))))
rect.hclust(hc, k = 3, border = col_pf[may])
legend("topright", bty = "n", fill = cols, border = NA, cex = 0.8, legend = levels(datos$perfil))
invisible(dev.off())

# 02 Codo y silueta
png_("02_eleccion_k.png", 2000, 900)
par(mfrow = c(1, 2), mar = c(4, 4.5, 3, 1))
plot(k_val, wss_k, type = "b", pch = 19, col = "#257de0", lwd = 2, las = 1,
     xlab = "Número de grupos (k)", ylab = "Suma de cuadrados dentro", main = "Método del codo", cex.main = 1)
abline(v = 3, lty = 2, col = "grey50")
plot(2:6, sil_k[-1], type = "b", pch = 19, col = "#257de0", lwd = 2, las = 1,
     xlab = "Número de grupos (k)", ylab = "Silueta promedio", main = "Silueta promedio", cex.main = 1)
abline(v = 3, lty = 2, col = "grey50")
invisible(dev.off())

# 03 Mapa de los grupos (las 7 preguntas resumidas en 2 ejes, como fviz_cluster)
pca <- prcomp(Z)
if (mean(pca$rotation[1:5, 1]) < 0) pca$x[, 1] <- -pca$x[, 1]   # derecha = más afectación
png_("03_mapa_grupos.png", 1800, 1450)
par(mar = c(4, 4, 4.5, 1))
plot(pca$x[, 1], pca$x[, 2], pch = 21, bg = cols[datos$perfil], col = "white", cex = 1.7, lwd = 1.5,
     xlab = "Eje 1: nivel de afectación por calor  (menos  <---  --->  más)", ylab = "Eje 2",
     las = 1, main = "Mapa de los grupos de estudiantes\n\n", cex.main = 1)
for (p in levels(datos$perfil)) {                 # contorno de cada grupo
  idx <- which(datos$perfil == p); h <- chull(pca$x[idx, 1:2])
  polygon(pca$x[idx[h], 1:2], border = col_pf[p], lty = 2)
}
legend("top", inset = c(0, -0.09), xpd = TRUE, horiz = TRUE, pt.bg = cols, pch = 21, col = "white",
       pt.cex = 1.5, bty = "n", cex = 0.8, legend = levels(datos$perfil))
invisible(dev.off())

# 04 Perfil de cada grupo (promedios)
png_("04_perfil_grupos.png", 2000, 1100)
par(mar = c(4.5, 4, 4.5, 1))
M <- t(med)
bp <- barplot(M, beside = TRUE, col = cols, border = "white", ylim = c(0, 5.4),
              names.arg = sub(" ", "\n", etiq), las = 1, cex.names = 0.72, ylab = "Promedio (1 a 5)",
              main = "¿Cómo responde cada grupo?\n\n", cex.main = 1)
text(bp, M + 0.18, sprintf("%.1f", M), cex = 0.55)
legend("top", inset = c(0, -0.11), xpd = TRUE, fill = cols, border = NA, bty = "n", horiz = TRUE, cex = 0.78,
       legend = paste0(levels(datos$perfil), " (", table(datos$perfil), ")"))
invisible(dev.off())

# 05 Distribución de respuestas 1-5
png_("05_distribucion_respuestas.png", 2000, 1250)
par(mar = c(7, 10, 3, 1))
Lk <- sapply(X, function(v) prop.table(table(factor(v, levels = 1:5)))) * 100
colnames(Lk) <- etiq
barplot(Lk[, ncol(Lk):1], horiz = TRUE, col = col_lik, border = "white", las = 1,
        xlab = "% de estudiantes", cex.names = 0.8,
        main = "Respuestas a las preguntas 10 a 16 (1 = nada ... 5 = muchísimo)", cex.main = 1)
legend("bottom", inset = c(0, -0.33), xpd = TRUE, horiz = TRUE, fill = col_lik, border = NA,
       bty = "n", legend = 1:5, cex = 0.8)
invisible(dev.off())

# 06 Estado de la ventilación
png_("06_estado_ventilacion.png", 2000, 950)
par(mar = c(4, 13, 3, 2))
tv <- sort(table(datos$vent_c))
bp <- barplot(tv, horiz = TRUE, col = ifelse(names(tv) == "Ventilación operativa", "#00b894", "#f47230"),
              border = NA, las = 1, cex.names = 0.8, xlim = c(0, max(tv) + 4), xlab = "N.º de estudiantes",
              main = "Estado real de la ventilación del aula más calurosa", cex.main = 1)
text(tv + 1.7, bp, paste0(tv, " (", round(100 * tv / sum(tv)), "%)"), cex = 0.75)
invisible(dev.off())

# 07 Calor vs. concentración (Spearman)
png_("07_calor_vs_concentracion.png", 1600, 1300)
par(mar = c(4.5, 4.5, 3, 1))
tb <- as.data.frame(table(datos$P10_calor, datos$P13_concentracion)); tb <- tb[tb$Freq > 0, ]
plot(as.numeric(as.character(tb$Var1)), as.numeric(as.character(tb$Var2)), cex = sqrt(tb$Freq) * 1.3,
     pch = 21, bg = "#8fb9ec", col = "#1f5fae", xlim = c(0.5, 5.5), ylim = c(0.5, 5.5), las = 1,
     xlab = "P10. Calor en el aula (1-5)", ylab = "P13. El calor afecta mi concentración (1-5)",
     main = "A más calor, más se afecta la concentración", cex.main = 1)
text(as.numeric(as.character(tb$Var1)), as.numeric(as.character(tb$Var2)), tb$Freq, cex = 0.7)
abline(lm(P13_concentracion ~ P10_calor, data = datos), col = "#f47230", lwd = 2, lty = 2)
mtext("Tamaño del círculo = n.º de estudiantes", side = 3, line = 0.2, cex = 0.7, col = "grey40")
invisible(dev.off())

# 08 Afectación según turno (Kruskal-Wallis)
png_("08_afectacion_por_turno.png", 1700, 1150)
par(mar = c(4, 4, 3, 1))
boxplot(indice ~ turno_c, data = datos, col = "#8fb9ec", border = "#1f5fae", las = 1,
        ylim = c(1, 5), xlab = "Turno con más clases", ylab = "Índice de afectación (1-5)",
        main = "La afectación es igual en todos los turnos", cex.main = 1)
stripchart(indice ~ turno_c, data = datos, vertical = TRUE, method = "jitter", add = TRUE,
           pch = 19, cex = 0.6, col = "#1f5fae")
invisible(dev.off())

# 09 Acción prioritaria (Chi-cuadrado)
png_("09_accion_prioritaria.png", 2000, 1050)
par(mar = c(5.5, 13, 3, 2))
tp <- sort(table(datos$prio_c))
bp <- barplot(tp, horiz = TRUE, col = "#257de0", border = NA, las = 1, cex.names = 0.8,
              xlim = c(0, max(tp) + 5), xlab = "N.º de estudiantes",
              main = "¿Qué debería hacer primero la universidad?", cex.main = 1)
abline(v = nrow(datos) / 5, lty = 2, col = "grey40")
text(tp + 2.2, bp, paste0(tp, " (", round(100 * tp / sum(tp)), "%)"), cex = 0.75)
mtext("Línea punteada = lo esperado si todas fueran igual de preferidas (20 %)", side = 1, line = 4.2, cex = 0.65, col = "grey40")
invisible(dev.off())

# 10 Acción prioritaria según perfil
png_("10_prioridad_por_perfil.png", 2000, 1250)
par(mar = c(8, 10, 3, 1))
pp <- prop.table(table(datos$perfil, datos$prio_c), 1) * 100
col5 <- c("#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac")
barplot(t(pp[3:1, ]), horiz = TRUE, col = col5, border = "white", las = 1, cex.names = 0.8,
        xlab = "% dentro de cada perfil", main = "Acción prioritaria elegida, según perfil", cex.main = 1)
legend("bottom", inset = c(0, -0.4), xpd = TRUE, ncol = 3, fill = col5, border = NA,
       bty = "n", legend = colnames(pp), cex = 0.7)
invisible(dev.off())

# Guardamos la base con el perfil de cada estudiante
write.csv(data.frame(id = 1:nrow(datos), datos[, c(vars, "turno_c", "vent_c", "prio_c", "indice")],
                     perfil = datos$perfil),
          "salidas/base_con_perfiles.csv", row.names = FALSE, fileEncoding = "UTF-8")
cat("\n\nListo: gráficos en /graficos y base con perfiles en /salidas\n")
