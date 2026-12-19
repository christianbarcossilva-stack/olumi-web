# -*- coding: utf-8 -*-
"""Textos de las herramientas gratis de Ondi (Scanner, Cámaras y Wifi) en la web de Ondi y en la portada (18/12) para los diccionarios comunes (/i18n/web/<idioma>.json).
Igual que servidor/web/idiomas-webs.py: una fila t(castellano, inglés, portugués, francés, chino, hindi) por texto y el paso que la vuelca.
    python3 servidor/web/idiomas-herramientas.py          suma lo que falta (lo que ya estaba en un diccionario NO se toca: lo usan otras páginas)
    python3 servidor/web/idiomas-herramientas.py --ver    solo dice qué falta, sin escribir
La portada ofrece los seis idiomas; la web de Ondi, castellano, inglés y portugués."""
import json, os, sys

T = {}
def t(es, en, pt, fr, zh, hi): T[es] = [en, pt, fr, zh, hi]

# ---------- web de Ondi · descargas y pie ----------
t("Herramientas gratis para el técnico", "Free tools for the technician", "Ferramentas grátis para o técnico", "Outils gratuits pour le technicien", "给技术员的免费工具", "तकनीशियन के लिए मुफ़्त टूल")
t("Para Windows, Mac y Linux, sin cuenta y sin instalar nada.", "For Windows, Mac and Linux, no account and nothing to install.", "Para Windows, Mac e Linux, sem conta e sem instalar nada.", "Pour Windows, Mac et Linux, sans compte et sans rien installer.", "支持 Windows、Mac 和 Linux，无需账号，无需安装。", "Windows, Mac और Linux के लिए, बिना अकाउंट और बिना कुछ इंस्टॉल किए।")
t("Encuentra cada equipo de la red, con su IP, su marca y lo que tiene abierto.", "Finds every device on the network, with its IP, its brand and what it has open.", "Encontra cada equipamento da rede, com seu IP, sua marca e o que tem aberto.", "Trouve chaque appareil du réseau, avec son IP, sa marque et ce qu’il a d’ouvert.", "找出网络中的每台设备，及其 IP、品牌和开放的服务。", "नेटवर्क का हर उपकरण ढूँढता है, उसके IP, ब्रांड और खुली सेवाओं के साथ।")
t("El diseño de CCTV sobre el plano, con la cobertura DORI y la vista en 3D.", "CCTV design on the floor plan, with DORI coverage and the 3D view.", "O projeto de CFTV sobre a planta, com a cobertura DORI e a vista em 3D.", "La conception CCTV sur le plan, avec la couverture DORI et la vue 3D.", "在平面图上设计监控系统，含 DORI 覆盖和 3D 视图。", "नक्शे पर CCTV डिज़ाइन, DORI कवरेज और 3D व्यू के साथ।")
t("El wifi predicho sobre el plano antes de instalar, y medido después, caminando.", "Wi-Fi predicted on the floor plan before installing, then measured on foot.", "O Wi-Fi previsto sobre a planta antes de instalar, e medido depois, caminhando.", "Le Wi-Fi prévu sur le plan avant l’installation, puis mesuré en marchant.", "安装前在平面图上预测 Wi-Fi，装好后边走边实测。", "इंस्टॉल करने से पहले नक्शे पर वाई-फ़ाई का अनुमान, और बाद में चलते-चलते माप।")
# el pie de cada herramienta (sin la frase de origen: Uruguay va solo como dirección, Christian 17/12)
t("Ondi Scanner es de Unity Tech.", "Ondi Scanner is made by Unity Tech.", "O Ondi Scanner é da Unity Tech.", "Ondi Scanner est un produit Unity Tech.", "Ondi Scanner 由 Unity Tech 出品。", "Ondi Scanner, Unity Tech का है।")
t("Ondi Cámaras es de Unity Tech", "Ondi Cameras is by Unity Tech", "O Ondi Câmeras é da Unity Tech", "Ondi Caméras est un produit Unity Tech", "Ondi 摄像头由 Unity Tech 出品", "Ondi Cameras, Unity Tech का है")
t("Ondi Wifi es de Unity Tech", "Ondi Wi-Fi is by Unity Tech", "O Ondi Wi-Fi é da Unity Tech", "Ondi Wi-Fi est un produit Unity Tech", "Ondi Wi-Fi 由 Unity Tech 出品", "Ondi Wi-Fi, Unity Tech का है")
t("Ver más", "Learn more", "Saiba mais", "En savoir plus", "了解更多", "और जानें")
t("Se baja desde la compu", "Download it on a computer", "Baixe no computador", "Se télécharge sur un ordinateur", "请在电脑上下载", "कंप्यूटर पर डाउनलोड करें")
t("Cómo se abre la primera vez", "How to open it the first time", "Como abrir pela primeira vez", "Comment l’ouvrir la première fois", "第一次怎么打开", "पहली बार कैसे खोलें")
t("Ondi Scanner", "Ondi Scanner", "Ondi Scanner", "Ondi Scanner", "Ondi Scanner", "Ondi Scanner")   # es un nombre: va igual (así el recuento de lo que falta no lo marca)
t("Herramientas", "Tools", "Ferramentas", "Outils", "工具", "टूल")

# ---------- portada (la de «Lo difícil lo hacemos nosotros») ----------
t("Herramientas gratis de Ondi", "Free Ondi tools", "Ferramentas grátis do Ondi", "Outils Ondi gratuits", "Ondi 免费工具", "Ondi के मुफ़्त टूल")
t("Herramientas gratis de Ondi:", "Free Ondi tools:", "Ferramentas grátis do Ondi:", "Outils Ondi gratuits :", "Ondi 免费工具：", "Ondi के मुफ़्त टूल:")
t("Para la compu del técnico: Windows, Mac y Linux, sin cuenta y sin instalar nada.", "For the technician’s computer: Windows, Mac and Linux, no account and nothing to install.", "Para o computador do técnico: Windows, Mac e Linux, sem conta e sem instalar nada.", "Pour l’ordinateur du technicien : Windows, Mac et Linux, sans compte et sans rien installer.", "适用于技术员的电脑：Windows、Mac 和 Linux，无需账号，无需安装。", "तकनीशियन के कंप्यूटर के लिए: Windows, Mac और Linux, बिना अकाउंट और बिना कुछ इंस्टॉल किए।")
t("Sus herramientas, gratis", "Its tools, free", "Suas ferramentas, grátis", "Ses outils, gratuits", "配套工具，免费", "इसके टूल, मुफ़्त")
t("Descargas de Olumi, Ondi y sus herramientas, con un botón para cada sistema.", "Downloads for Olumi, Ondi and its tools, with a button for each system.", "Downloads do Olumi, do Ondi e das suas ferramentas, com um botão para cada sistema.", "Téléchargements d’Olumi, d’Ondi et de ses outils, avec un bouton pour chaque système.", "Olumi、Ondi 及其工具的下载，每个系统一个按钮。", "Olumi, Ondi और उसके टूल के डाउनलोड, हर सिस्टम के लिए एक बटन।")
t("Descargar gratis", "Free download", "Baixar grátis", "Télécharger gratuitement", "免费下载", "मुफ़्त डाउनलोड")
t("Ondi Cámaras", "Ondi Cameras", "Ondi Câmeras", "Ondi Caméras", "Ondi 摄像头", "Ondi Cameras")
t("Ondi Wifi", "Ondi Wi-Fi", "Ondi Wi-Fi", "Ondi Wi-Fi", "Ondi Wi-Fi", "Ondi Wi-Fi")
t("Scanner", "Scanner", "Scanner", "Scanner", "Scanner", "Scanner")
t("Cámaras", "Cameras", "Câmeras", "Caméras", "摄像头", "कैमरे")
t("Wifi", "Wi-Fi", "Wi-Fi", "Wi-Fi", "Wi-Fi", "वाई-फ़ाई")
t("Vista previa · todavía no es la página pública", "Preview · not the public page yet", "Prévia · ainda não é a página pública", "Aperçu · ce n’est pas encore la page publique", "预览 · 尚未公开", "प्रीव्यू · अभी सार्वजनिक पेज नहीं")

if __name__ == '__main__':
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'i18n', 'web')
    ver = '--ver' in sys.argv
    for i, l in enumerate(['en', 'pt', 'fr', 'zh', 'hi']):
        f = os.path.join(raiz, l + '.json'); j = json.load(open(f, encoding='utf-8')); d = j.setdefault('t', {}); n = 0; otros = []
        for es, tr in T.items():
            if es in d:
                if d[es] != tr[i]: otros.append(es)
                continue
            d[es] = tr[i]; n += 1
        if n and not ver: open(f, 'w', encoding='utf-8').write(json.dumps(j, ensure_ascii=False, separators=(',', ':')))
        print(l, ('faltan ' if ver else 'sumadas ') + str(n), '· ya estaban con otra traducción (quedan como estaban): ' + str(len(otros)))
        if ver or '--otros' in sys.argv:
            for es in otros: print('   ', es, '→', d[es])
