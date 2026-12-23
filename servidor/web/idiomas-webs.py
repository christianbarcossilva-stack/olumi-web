# -*- coding: utf-8 -*-
"""Textos nuevos de las webs de Olumi, Ondi, Kliva, Descargas, Seguridad y la portada (puesta al día del 18/12) en los diccionarios comunes (/i18n/web/<idioma>.json).

Igual que servidor/web/portada/idiomas.py: una fila t(castellano, inglés, portugués, francés, chino, hindi) por texto y el paso que la vuelca.
    python3 servidor/web/idiomas-webs.py          suma lo que falta (lo que ya estaba en un diccionario NO se toca: lo usan otras páginas; salvo lo de CORRIGE, que estaba mal)
    python3 servidor/web/idiomas-webs.py --ver    solo dice qué falta, sin escribir
Inglés y portugués: las webs los ofrecen. Francés, chino e hindi: borrador, para cuando esas webs los ofrezcan (hoy solo la portada).
Si al subir hay un choque en los diccionarios con otro equipo, se toma el de ellos y se vuelve a correr esto. Después, subir V_DIC en idiomas_web.py.
"""
import json, os, re, sys

T = {}
def t(es, en, pt, fr, zh, hi): T[es] = [en, pt, fr, zh, hi]

# ---------- Olumi · Lo nuevo (1.61 y 1.62 en la app) ----------
t("Ya está en la app.", "Now in the app.", "Já está no app.", "Déjà dans l’app.", "已在应用中上线。", "अब ऐप में है।")
t("Llegó a todas las empresas el 17 de diciembre, con Olumi 1.61 y 1.62. Primero, para el equipo que vende y cotiza todos los días.",
  "It reached every company on December 17, with Olumi 1.61 and 1.62. First, for the team that sells and quotes every day.",
  "Chegou a todas as empresas em 17 de dezembro, com o Olumi 1.61 e 1.62. Primeiro, para a equipe que vende e orça todos os dias.",
  "Arrivé dans toutes les entreprises le 17 décembre, avec Olumi 1.61 et 1.62. D’abord, pour l’équipe qui vend et chiffre chaque jour.",
  "12 月 17 日随 Olumi 1.61 和 1.62 推送给所有公司。首先，是给每天做销售和报价的团队。",
  "17 दिसंबर को Olumi 1.61 और 1.62 के साथ सभी कंपनियों तक पहुँचा। पहले, उस टीम के लिए जो रोज़ बेचती और कोटेशन बनाती है।")
t("Y para la operación, de punta a punta.", "And for operations, end to end.", "E para a operação, de ponta a ponta.", "Et pour l’exploitation, de bout en bout.", "还有运营，从头到尾。", "और ऑपरेशन के लिए, शुरू से आख़िर तक।")
t("El día del técnico, en orden", "The technician's day, in order", "O dia do técnico, em ordem", "La journée du technicien, en ordre", "技术员的一天，井井有条", "तकनीशियन का दिन, क्रम से")
t("Mi día trae la ruta con las paradas en orden y la abre en el mapa. El técnico avisa «Voy en camino», marca la llegada y el fin, y en la oficina En vivo muestra quién está trabajando ahora. Lo mismo para las empresas tercerizadas: aceptan el trabajo, marcan llegada y fin con foto y GPS, y mandan su parte diario.",
  "My day brings the route with the stops in order and opens it on the map. The technician sends “On my way”, checks in on arrival and at the end, and at the office Live shows who is working right now. The same goes for subcontractor companies: they accept the job, check in and out with a photo and GPS, and send their daily report.",
  "Meu dia traz a rota com as paradas em ordem e abre no mapa. O técnico avisa “Estou a caminho”, marca a chegada e o fim, e no escritório Ao vivo mostra quem está trabalhando agora. O mesmo para as empresas terceirizadas: aceitam o trabalho, marcam chegada e fim com foto e GPS e enviam o relatório diário.",
  "Ma journée affiche la tournée avec les arrêts dans l’ordre et l’ouvre sur la carte. Le technicien prévient « J’arrive », pointe l’arrivée et la fin, et au bureau En direct montre qui travaille en ce moment. Pareil pour les sous-traitants : ils acceptent le travail, pointent l’arrivée et la fin avec photo et GPS, et envoient leur rapport du jour.",
  "“我的一天”按顺序列出路线站点，并在地图中打开。技术员发送“我在路上”，打卡到达和完工；办公室的“实时”里能看到谁正在干活。外包公司也一样：接单、用照片和 GPS 打卡到达与完工，并提交每日报告。",
  "मेरा दिन रूट को पड़ावों के क्रम में दिखाता है और नक्शे में खोलता है। तकनीशियन «रास्ते में हूँ» भेजता है, पहुँचना और काम ख़त्म होना दर्ज करता है, और दफ़्तर में लाइव दिखाता है कि अभी कौन काम कर रहा है। बाहरी ठेका कंपनियों के लिए भी यही: वे काम स्वीकार करती हैं, फ़ोटो और GPS के साथ पहुँचना और ख़त्म होना दर्ज करती हैं, और अपनी दैनिक रिपोर्ट भेजती हैं।")
t("Listas de control por tipo de trabajo", "Checklists by job type", "Listas de verificação por tipo de trabalho", "Listes de contrôle par type de travail", "按工作类型的检查清单", "काम के प्रकार के हिसाब से चेकलिस्ट")
t("Vienen armadas para cámaras, fibra, cableado, control de acceso, alarma, mantenimiento y reclamos, y se ajustan en Catálogo. Cada control puede pedir una foto de antes o de después, o una medida; los obligatorios no dejan cerrar la visita.",
  "They come ready for cameras, fiber, cabling, access control, alarms, maintenance and complaints, and you adjust them in Catalog. Each item can ask for a before or after photo, or a measurement; required items keep the visit from closing.",
  "Vêm prontas para câmeras, fibra, cabeamento, controle de acesso, alarme, manutenção e reclamações, e se ajustam no Catálogo. Cada item pode pedir uma foto de antes ou de depois, ou uma medida; os obrigatórios não deixam fechar a visita.",
  "Elles sont prêtes pour les caméras, la fibre, le câblage, le contrôle d’accès, l’alarme, la maintenance et les réclamations, et se règlent dans Catalogue. Chaque point peut demander une photo avant ou après, ou une mesure ; les points obligatoires empêchent de clôturer la visite.",
  "已为摄像头、光纤、布线、门禁、报警、维护和投诉预先配好，可在“目录”中调整。每一项都可以要求施工前或施工后的照片，或一个测量值；必填项没完成就不能结束上门。",
  "कैमरे, फ़ाइबर, केबलिंग, एक्सेस कंट्रोल, अलार्म, मेंटेनेंस और शिकायतों के लिए पहले से तैयार आती हैं, और कैटलॉग में बदली जा सकती हैं। हर जाँच पहले या बाद की फ़ोटो, या कोई माप माँग सकती है; ज़रूरी जाँचें पूरी हुए बिना विज़िट बंद नहीं होती।")
t("Informes en PDF, para el cliente o internos", "PDF reports, for the customer or internal", "Relatórios em PDF, para o cliente ou internos", "Rapports PDF, pour le client ou internes", "PDF 报告，给客户或内部使用", "PDF रिपोर्ट, ग्राहक के लिए या अंदरूनी")
t("De servicio, de obra o de reclamo, con la cronología, la lista de control, las fotos de antes y después y la firma. La versión del cliente sale sin costos ni notas internas. En Reportes › Operación, los plazos cumplidos por técnico, cuadrilla o tercerizada.",
  "Service, project or complaint reports, with the timeline, the checklist, before and after photos and the signature. The customer version leaves out costs and internal notes. In Reports › Operations, deadlines met by technician, crew or subcontractor.",
  "De serviço, de obra ou de reclamação, com a cronologia, a lista de verificação, as fotos de antes e depois e a assinatura. A versão do cliente sai sem custos nem notas internas. Em Relatórios › Operação, os prazos cumpridos por técnico, equipe ou terceirizada.",
  "D’intervention, de chantier ou de réclamation, avec la chronologie, la liste de contrôle, les photos avant et après et la signature. La version client sort sans coûts ni notes internes. Dans Rapports › Exploitation, les délais tenus par technicien, équipe ou sous-traitant.",
  "服务、工程或投诉报告，包含时间线、检查清单、施工前后照片和签名。给客户的版本不含成本和内部备注。在“报表 › 运营”中，可按技术员、班组或外包公司查看按时完成情况。",
  "सर्विस, प्रोजेक्ट या शिकायत की रिपोर्ट, समय-क्रम, चेकलिस्ट, पहले और बाद की फ़ोटो और हस्ताक्षर के साथ। ग्राहक वाली प्रति में लागत और अंदरूनी नोट नहीं होते। रिपोर्ट › ऑपरेशन में, तकनीशियन, टीम या ठेका कंपनी के हिसाब से समय-सीमा का पालन।")
t("Sigue trabajando sin señal", "Keeps working with no signal", "Continua funcionando sem sinal", "Continue de fonctionner sans réseau", "没有信号也能继续工作", "सिग्नल न होने पर भी काम चलता रहता है")
t("En un sótano, un galpón o una obra, lo que se carga queda en el equipo y sube solo cuando vuelve la conexión. Una etiqueta chica avisa que no hay señal, sin un cartel que tape la pantalla.",
  "In a basement, a warehouse or a job site, whatever you enter stays on the device and uploads by itself when the connection is back. A small tag says there is no signal, with no banner covering the screen.",
  "Num subsolo, num galpão ou numa obra, o que se registra fica no aparelho e sobe sozinho quando a conexão volta. Uma etiqueta pequena avisa que não há sinal, sem um aviso que tape a tela.",
  "Dans un sous-sol, un entrepôt ou sur un chantier, ce que l’on saisit reste sur l’appareil et se synchronise tout seul quand la connexion revient. Une petite étiquette signale l’absence de réseau, sans bandeau qui cache l’écran.",
  "在地下室、仓库或工地，录入的内容先存在设备上，网络恢复后自动上传。一个小标签提示没有信号，不会用横幅挡住屏幕。",
  "तहख़ाने, गोदाम या साइट पर, जो भी दर्ज करें वह डिवाइस में रहता है और कनेक्शन लौटते ही अपने आप अपलोड हो जाता है। एक छोटा लेबल बताता है कि सिग्नल नहीं है, स्क्रीन ढकने वाला कोई बैनर नहीं।")
t("Lo que viene después: los equipos de cada cliente con su garantía, el cobro con Mercado Pago desde el portal, la ruta con los minutos de manejo y el cierre de sesión por inactividad.",
  "What comes next: each customer's equipment with its warranty, payments with Mercado Pago from the portal, the route with driving minutes, and sign-out after inactivity.",
  "O que vem depois: os equipamentos de cada cliente com a garantia, a cobrança com Mercado Pago pelo portal, a rota com os minutos de direção e o encerramento da sessão por inatividade.",
  "Ce qui vient ensuite : les équipements de chaque client avec leur garantie, le paiement par Mercado Pago depuis le portail, la tournée avec les minutes de trajet et la déconnexion après inactivité.",
  "接下来：每个客户的设备及其保修、在门户中用 Mercado Pago 付款、带驾驶分钟数的路线，以及闲置后自动退出登录。",
  "आगे क्या आ रहा है: हर ग्राहक के उपकरण उनकी वारंटी के साथ, पोर्टल से Mercado Pago द्वारा भुगतान, ड्राइविंग मिनटों के साथ रूट, और निष्क्रिय रहने पर सत्र बंद होना।")

# ---------- Ondi · lo que llegó a la app (16/12) ----------
t("Lo último que llegó a Ondi.", "The latest in Ondi.", "O que acabou de chegar ao Ondi.", "Les dernières nouveautés d’Ondi.", "Ondi 最新上线的功能。", "Ondi में सबसे नया क्या आया।")
t("Ya está en la app de todos, desde el 16 de diciembre. Primero, las herramientas para el relevamiento, adentro de Ondi en Herramientas: guardás en la cuenta y lo que encontrás pasa al cliente.",
  "It's in everyone's app since December 16. First, the site survey tools, inside Ondi under Tools: you save to your account and whatever you find goes to the customer.",
  "Já está no app de todos desde 16 de dezembro. Primeiro, as ferramentas de levantamento, dentro do Ondi em Ferramentas: você salva na conta e o que encontrar passa para o cliente.",
  "Disponible pour tous depuis le 16 décembre. D’abord, les outils de relevé, dans Ondi sous Outils : vous enregistrez dans le compte et ce que vous trouvez passe au client.",
  "自 12 月 16 日起所有人的应用里都有了。首先是现场勘察工具，在 Ondi 的“工具”中：保存在账户里，找到的设备直接归到客户名下。",
  "16 दिसंबर से सबके ऐप में है। पहले, सर्वे के टूल, Ondi में टूल्स के अंदर: आप खाते में सहेजते हैं और जो मिलता है वह ग्राहक के पास चला जाता है।")
t("Escaneo de red", "Network scan", "Varredura de rede", "Scan réseau", "网络扫描", "नेटवर्क स्कैन")
t("Todo lo que hay en la red", "Everything on the network", "Tudo o que há na rede", "Tout ce qu’il y a sur le réseau", "网络上的一切", "नेटवर्क पर जो कुछ है")
t("Encuentra cámaras, grabadores, switches, access points y compus, con su fabricante y lo que tienen abierto, y te avisa de la cámara sin activar. Los equipos que encontrás se suman al cliente. También se baja gratis como",
  "It finds cameras, recorders, switches, access points and computers, with their maker and what they have open, and flags the camera that was never activated. The devices you find are added to the customer. It is also a free download as",
  "Encontra câmeras, gravadores, switches, access points e computadores, com o fabricante e o que têm aberto, e avisa da câmera não ativada. Os equipamentos encontrados são somados ao cliente. Também se baixa grátis como",
  "Il trouve caméras, enregistreurs, switchs, points d’accès et ordinateurs, avec leur fabricant et ce qu’ils ont d’ouvert, et signale la caméra non activée. Les équipements trouvés s’ajoutent au client. Aussi en téléchargement gratuit avec",
  "能找到摄像头、录像机、交换机、无线接入点和电脑，显示厂商和开放的服务，并提醒尚未激活的摄像头。找到的设备会加入客户名下。也可以免费下载：",
  "कैमरे, रिकॉर्डर, स्विच, एक्सेस पॉइंट और कंप्यूटर ढूँढता है, उनके निर्माता और खुली सेवाओं के साथ, और बिना ऐक्टिवेट किए कैमरे की सूचना देता है। मिले उपकरण ग्राहक में जुड़ जाते हैं। मुफ़्त डाउनलोड भी:")
t("Cámaras", "Cameras", "Câmeras", "Caméras", "摄像头", "कैमरे")
t("El diseño de CCTV, antes de instalar", "CCTV design, before installing", "O projeto de CFTV, antes de instalar", "La conception vidéosurveillance, avant d’installer", "安装前先做好监控设计", "इंस्टॉल करने से पहले CCTV डिज़ाइन")
t("Ponés cada cámara en el plano y ves hasta dónde identifica, reconoce u observa, con la vista de la cámara de día y de noche. Sale el informe en PDF para el cliente.",
  "You place each camera on the floor plan and see how far it identifies, recognizes or observes, with the camera's view by day and by night. The PDF report for the customer comes out of it.",
  "Você coloca cada câmera na planta e vê até onde ela identifica, reconhece ou observa, com a vista da câmera de dia e de noite. Sai o relatório em PDF para o cliente.",
  "Vous placez chaque caméra sur le plan et voyez jusqu’où elle identifie, reconnaît ou observe, avec la vue de la caméra de jour et de nuit. Le rapport PDF pour le client en sort.",
  "把每个摄像头放到平面图上，就能看到它在多远内可以识别、辨认或观察，并附带白天和夜间的画面。直接生成给客户的 PDF 报告。",
  "हर कैमरे को नक्शे पर रखें और देखें कि वह कितनी दूर तक पहचानता, पहचान पाता या देखता है, दिन और रात के कैमरा दृश्य के साथ। ग्राहक के लिए PDF रिपोर्ट बनती है।")
t("Wifi", "Wifi", "Wifi", "Wifi", "Wifi", "Wifi")
t("El wifi, predicho y medido", "Wifi, predicted and measured", "O wifi, previsto e medido", "Le wifi, prévu et mesuré", "Wi-Fi：先预测，再实测", "वाई-फ़ाई, अनुमानित और मापा हुआ")
t("Ubicás los access points y la señal se pinta sobre el plano, sala por sala; después la medís en el lugar y ves la diferencia. También con su informe en PDF.",
  "You place the access points and the signal is painted on the floor plan, room by room; then you measure it on site and see the difference. Also with its PDF report.",
  "Você posiciona os access points e o sinal é pintado na planta, sala por sala; depois mede no local e vê a diferença. Também com o relatório em PDF.",
  "Vous placez les points d’accès et le signal se dessine sur le plan, pièce par pièce ; puis vous le mesurez sur place et voyez l’écart. Avec son rapport PDF aussi.",
  "摆好无线接入点，信号就按房间画在平面图上；之后到现场实测，看看差别。同样附带 PDF 报告。",
  "एक्सेस पॉइंट रखें और सिग्नल नक्शे पर कमरा-दर-कमरा रंग जाता है; फिर साइट पर मापें और फ़र्क देखें। इसकी भी PDF रिपोर्ट।")
t("Relevamiento", "Site survey", "Levantamento", "Relevé", "现场勘察", "सर्वे")
t("Conexiones y energía, rack por rack", "Connections and power, rack by rack", "Conexões e energia, rack por rack", "Connexions et énergie, baie par baie", "逐个机柜记录连接和电源", "कनेक्शन और बिजली, हर रैक की")
t("Las relevás en el lugar o las pegás desde Excel. El informe suma la tabla de energía, y el plano de cada planta sale en PDF.",
  "You survey them on site or paste them from Excel. The report adds the power table, and each floor plan comes out as a PDF.",
  "Você levanta no local ou cola do Excel. O relatório inclui a tabela de energia, e a planta de cada andar sai em PDF.",
  "Vous les relevez sur place ou les collez depuis Excel. Le rapport ajoute le tableau d’énergie, et le plan de chaque étage sort en PDF.",
  "可以现场记录，也可以从 Excel 粘贴。报告会加上电源表，每层的平面图都能导出 PDF。",
  "साइट पर दर्ज करें या Excel से चिपकाएँ। रिपोर्ट में बिजली की तालिका जुड़ती है, और हर मंज़िल का नक्शा PDF में निकलता है।")
t("Maqueta", "3D model", "Maquete", "Maquette", "3D 模型", "3D मॉडल")
t("La maqueta, entre varios", "The 3D model, together", "A maquete, a várias mãos", "La maquette, à plusieurs", "多人同时进入 3D 模型", "3D मॉडल, कई लोग साथ")
t("Ves quién más está recorriendo el predio, con su nombre, y podés ir caminando a su lado. Desde la ficha de un equipo, rack o gabinete sale el pedido de servicio.",
  "You see who else is walking through the site, with their name, and you can walk next to them. The service request comes straight from the card of a device, rack or cabinet.",
  "Você vê quem mais está percorrendo o local, com o nome, e pode ir caminhando ao lado. Da ficha de um equipamento, rack ou gabinete sai o pedido de serviço.",
  "Vous voyez qui d’autre parcourt le site, avec son nom, et pouvez marcher à côté. La demande d’intervention part de la fiche d’un équipement, d’une baie ou d’un coffret.",
  "能看到还有谁在场地里走动、叫什么名字，还可以走到他旁边。在设备、机柜或箱体的详情页里直接发起服务请求。",
  "आप देखते हैं कि साइट पर और कौन घूम रहा है, उसके नाम के साथ, और उसके साथ-साथ चल सकते हैं। किसी उपकरण, रैक या कैबिनेट के कार्ड से ही सर्विस अनुरोध निकलता है।")
t("Racks", "Racks", "Racks", "Baies", "机柜", "रैक")
t("Cables de boca a boca, en 3D", "Port-to-port cables, in 3D", "Cabos de porta a porta, em 3D", "Câbles de port à port, en 3D", "端口到端口的线缆，3D 呈现", "पोर्ट से पोर्ट केबल, 3D में")
t("Arrastrás el patch cord de una boca a otra sobre el rack. Tu personaje, tus ajustes y tu barra rápida te siguen en cualquier compu.",
  "You drag the patch cord from one port to another on the rack. Your character, your settings and your quick bar follow you on any computer.",
  "Você arrasta o patch cord de uma porta a outra no rack. Seu personagem, seus ajustes e sua barra rápida te acompanham em qualquer computador.",
  "Vous faites glisser le cordon d’un port à l’autre sur la baie. Votre personnage, vos réglages et votre barre rapide vous suivent sur n’importe quel ordinateur.",
  "在机柜上把跳线从一个端口拖到另一个端口。你的角色、设置和快捷栏在任何电脑上都跟着你。",
  "रैक पर पैच कॉर्ड को एक पोर्ट से दूसरे तक खींचें। आपका किरदार, आपकी सेटिंग्स और क्विक बार किसी भी कंप्यूटर पर साथ रहते हैं।")

# ---------- Portada (la de hoy, /) · Girvo, Linux, Ondi Scanner ----------
t("Flujos y agentes de IA", "Workflows and AI agents", "Fluxos e agentes de IA", "Flux et agents IA", "流程与 AI 智能体", "फ़्लो और AI एजेंट")
t("Puertas adentro · muy pronto", "In-house · coming soon", "Uso interno · em breve", "En interne · bientôt", "内部使用中 · 即将推出", "अंदरूनी उपयोग · जल्द आ रहा है")
t("Lo que se repite, se hace solo.", "What repeats, runs by itself.", "O que se repete se faz sozinho.", "Ce qui se répète se fait tout seul.", "重复的工作自动完成。", "जो दोहराया जाता है, अपने आप होता है।")
t("Flujos y agentes de inteligencia artificial que atienden el WhatsApp, leen el correo, avisan y anotan, con tu aprobación cuando hace falta. Hoy lo usamos puertas adentro en Unity Tech; muy pronto, para tu empresa.",
  "Workflows and artificial intelligence agents that answer WhatsApp, read email, send alerts and keep records, with your approval when it is needed. Today we use it in-house at Unity Tech; very soon, for your company.",
  "Fluxos e agentes de inteligência artificial que atendem o WhatsApp, leem o e-mail, avisam e registram, com a sua aprovação quando precisa. Hoje usamos internamente na Unity Tech; muito em breve, para a sua empresa.",
  "Des flux et des agents d’intelligence artificielle qui répondent sur WhatsApp, lisent les e-mails, préviennent et notent, avec votre accord quand il le faut. Aujourd’hui nous l’utilisons en interne chez Unity Tech ; très bientôt, pour votre entreprise.",
  "由流程和人工智能智能体来回复 WhatsApp、读取邮件、发提醒、做记录，需要时先经你批准。目前在 Unity Tech 内部使用；很快就会面向你的公司。",
  "आर्टिफ़िशियल इंटेलिजेंस वाले फ़्लो और एजेंट जो WhatsApp का जवाब देते हैं, ईमेल पढ़ते हैं, सूचना देते हैं और दर्ज करते हैं, ज़रूरत हो तो आपकी मंज़ूरी से। आज हम इसे Unity Tech में अंदरूनी तौर पर इस्तेमाल करते हैं; बहुत जल्द, आपकी कंपनी के लिए।")
t("Conocer Girvo", "Discover Girvo", "Conhecer o Girvo", "Découvrir Girvo", "了解 Girvo", "Girvo के बारे में जानें")
t("Avisame cuando salga", "Let me know when it launches", "Me avise quando sair", "Prévenez-moi à la sortie", "上线时通知我", "लॉन्च होने पर मुझे बताएँ")
t("Ondi Scanner · gratis", "Ondi Scanner · free", "Ondi Scanner · grátis", "Ondi Scanner · gratuit", "Ondi Scanner · 免费", "Ondi Scanner · मुफ़्त")
t("Girvo", "Girvo", "Girvo", "Girvo", "Girvo", "Girvo")

# ---------- Seguridad ----------
t("Actualizado el 18 de diciembre de 2026.", "Updated on December 18, 2026.", "Atualizado em 18 de dezembro de 2026.", "Mis à jour le 18 décembre 2026.", "更新于 2026 年 12 月 18 日。", "18 दिसंबर 2026 को अपडेट किया गया।")
t("La doble verificación (un código del teléfono además de la contraseña), que Olumi ya tiene, suma códigos de rescate, la lista de equipos con la sesión abierta y el cierre por inactividad, y llega a Ondi.",
  "Two-step verification (a code from your phone on top of the password), which Olumi already has, adds recovery codes, the list of devices with an open session and sign-out after inactivity, and comes to Ondi.",
  "A verificação em duas etapas (um código do celular além da senha), que o Olumi já tem, ganha códigos de recuperação, a lista de aparelhos com a sessão aberta e o encerramento por inatividade, e chega ao Ondi.",
  "La vérification en deux étapes (un code du téléphone en plus du mot de passe), que Olumi a déjà, ajoute des codes de secours, la liste des appareils avec une session ouverte et la déconnexion après inactivité, et arrive dans Ondi.",
  "两步验证（密码之外再输入手机上的验证码）Olumi 已经有了，现在增加备用恢复码、已登录设备列表和闲置自动退出，并且也来到 Ondi。",
  "दो-चरणीय सत्यापन (पासवर्ड के साथ फ़ोन का एक कोड), जो Olumi में पहले से है, अब रिकवरी कोड, खुले सत्र वाले उपकरणों की सूची और निष्क्रिय रहने पर सत्र बंद होना जोड़ता है, और Ondi में आता है।")

# ---------- Olumi · el pase del inicio D (18/12 noche) ----------
# la tarjeta «Visitas cerradas hoy» de la página anterior (queda en /nuevo/olumi-anterior/ para volver atrás): dos frases salían en castellano
t("Martín cerró el mantenimiento del edificio", "Martín closed the building maintenance", "Martín fechou a manutenção do prédio", "Martín a clôturé la maintenance de l’immeuble", "Martín 完成了大楼维护", "Martín ने इमारत का रखरखाव पूरा किया")
t("Lucía pasó un WhatsApp a ticket", "Lucía turned a WhatsApp into a ticket", "Lucía transformou um WhatsApp em chamado", "Lucía a transformé un WhatsApp en ticket", "Lucía 把一条 WhatsApp 转成了工单", "Lucía ने एक WhatsApp को टिकट में बदला")
t("Diego cerró la visita en Barraca Norte", "Diego closed the visit at Barraca Norte", "Diego fechou a visita na Barraca Norte", "Diego a clôturé la visite chez Barraca Norte", "Diego 完成了 Barraca Norte 的上门服务", "Diego ने Barraca Norte की विज़िट पूरी की")
# la flecha de bajar de las webs (su nombre para el lector de pantalla): «Bajar» es bajar por la página, no descargar
t("Bajar: un día en tu empresa", "Scroll down: a day at your company", "Descer: um dia na sua empresa", "Descendre\u00a0: une journée dans votre entreprise", "向下滚动：你公司的一天", "नीचे जाएँ: आपकी कंपनी में एक दिन")
t("Bajar: una noche en un parque logístico", "Scroll down: a night at a logistics park", "Descer: uma noite num parque logístico", "Descendre\u00a0: une nuit dans un parc logistique", "向下滚动：物流园区的一夜", "नीचे जाएँ: एक लॉजिस्टिक्स पार्क में एक रात")
t("Bajar: una semana con Kliva", "Scroll down: a week with Kliva", "Descer: uma semana com o Kliva", "Descendre\u00a0: une semaine avec Kliva", "向下滚动：与 Kliva 共度一周", "नीचे जाएँ: Kliva के साथ एक हफ़्ता")
# el título y el segundo botón de la entrada, en el borrador de francés, chino e hindi (inglés y portugués ya estaban)
t("Tu empresa,", "Your company,", "Sua empresa,", "Votre entreprise,", "你的公司，", "आपकी कंपनी,")
t("virtual y viva.", "virtual and alive.", "virtual e viva.", "virtuelle et vivante.", "虚拟又鲜活。", "वर्चुअल और जीवंत।")
t("Pedir una demo", "Request a demo", "Pedir uma demo", "Demander une démo", "预约演示", "डेमो माँगें")
# en chino (borrador) el título de la primera placa no entraba en la pila: más corto, como en hindi
t("WhatsApp de Barraca Norte", "WhatsApp from Barraca Norte", "WhatsApp da Barraca Norte", "WhatsApp de Barraca Norte", "Barraca Norte 的 WhatsApp", "Barraca Norte का WhatsApp")
# Christian 17/12: Uruguay va solo en el pie, como dirección (ni «hecho en…» ni en la entrada de Olumi)
t("Lo usamos todos los días en nuestras propias obras de fibra, cámaras y redes. Probalo con tu equipo 30 días, sin tarjeta.",
  "We use it every day on our own fiber, camera and network jobs. Try it with your team for 30 days, no card needed.",
  "Usamos todos os dias nas nossas próprias obras de fibra, câmeras e redes. Teste com sua equipe por 30 dias, sem cartão.",
  "Nous l’utilisons chaque jour sur nos propres chantiers de fibre, de caméras et de réseaux. Essayez-le avec votre équipe pendant 30 jours, sans carte.",
  "我们每天都在自己的光纤、摄像头和网络工程中使用它。和你的团队免费试用 30 天，无需绑卡。",
  "हम इसे रोज़ अपने फ़ाइबर, कैमरा और नेटवर्क के कामों में इस्तेमाल करते हैं। अपनी टीम के साथ 30 दिन आज़माएँ, बिना कार्ड के।")
# Ondi · lo que llegó el 23/12 y Ondi Scanner 1.9.2
t("Ya está en la app de todos, desde el 23 de diciembre.", "In everyone’s app since December 23.", "No app de todos desde 23 de dezembro.", "Dans l’app de tous depuis le 23 décembre.", "自 12 月 23 日起，已在所有人的应用中上线。", "23 दिसंबर से सबके ऐप में।")
t("El predio ocupa toda la pantalla", "The site fills the whole screen", "O local ocupa a tela inteira", "Le site occupe tout l’écran", "园区占满整个屏幕", "परिसर पूरी स्क्रीन पर")
t("Entrás y ya estás en el lugar. Los datos flotan encima y se abren al tocar. Si preferís números o una sala de control, lo elegís en Apariencia.", "Open it and you’re already there. The data floats on top and opens with a tap. If you’d rather have numbers or a control room, pick it in Appearance.", "Você entra e já está no local. Os dados flutuam por cima e abrem com um toque. Se preferir números ou uma sala de controle, escolha em Aparência.", "Vous ouvrez, vous y êtes. Les données flottent au-dessus et s’ouvrent d’un toucher. Si vous préférez des chiffres ou une salle de contrôle, choisissez dans Apparence.", "打开即身临其境。数据悬浮其上，轻点即可展开。如果更喜欢数字看板或控制室，可在“外观”中选择。", "खोलते ही आप वहीं होते हैं। डेटा ऊपर तैरता है और छूने पर खुलता है। अगर आँकड़े या कंट्रोल रूम पसंद है, तो “रूप” में चुनें।")
t("Documentación", "Documentation", "Documentação", "Documentation", "文档", "दस्तावेज़")
t("Los racks se arman solos", "Racks build themselves", "Os racks se montam sozinhos", "Les baies se montent toutes seules", "机柜自动生成", "रैक अपने आप बनते हैं")
t("Ondi lee los switches y propone cada rack con sus bocas, sus enlaces y lo que hay en la punta. Vos corregís y confirmás. «Toda la red» suma el mapa, las direcciones IP y el inventario.", "Ondi reads the switches and proposes each rack with its ports, its links and what’s at the other end. You correct and confirm. “Whole network” adds the map, the IP addresses and the inventory.", "O Ondi lê os switches e propõe cada rack com suas portas, seus enlaces e o que há na ponta. Você corrige e confirma. “Toda a rede” traz o mapa, os endereços IP e o inventário.", "Ondi lit les switches et propose chaque baie avec ses ports, ses liaisons et ce qu’il y a au bout. Vous corrigez et confirmez. « Tout le réseau » ajoute la carte, les adresses IP et l’inventaire.", "Ondi 读取交换机，为每个机柜给出端口、链路和另一端设备的方案。由你修改并确认。“全网”还包含拓扑图、IP 地址和资产清单。", "Ondi स्विच पढ़ता है और हर रैक को उसके पोर्ट, लिंक और दूसरे छोर के उपकरण के साथ सुझाता है। आप सुधारते और पुष्टि करते हैं। “पूरा नेटवर्क” में नक्शा, IP पते और इन्वेंटरी है।")
t("Relevar la patchera, sin planillas", "Map the patch panel, no spreadsheets", "Mapear o patch panel, sem planilhas", "Relever le panneau de brassage, sans tableur", "梳理配线架，无需表格", "पैच पैनल का मैप, बिना स्प्रेडशीट")
t("Desenchufás un cable, lo volvés a enchufar y Ondi anota de qué puerto del switch era. Te dice en voz alta cuál sigue. Se usa con Ondi Scanner, gratis.", "Unplug a cable, plug it back in, and Ondi writes down which switch port it was. It tells you out loud which one is next. Works with Ondi Scanner, free.", "Você desconecta um cabo, conecta de novo e o Ondi anota de que porta do switch era. Ele diz em voz alta qual é o próximo. Funciona com o Ondi Scanner, grátis.", "Débranchez un câble, rebranchez-le : Ondi note de quel port du switch il venait. Il vous dit à voix haute lequel est le suivant. Fonctionne avec Ondi Scanner, gratuit.", "拔下一根网线再插回去，Ondi 就会记下它对应交换机的哪个端口，并语音提示下一个。配合免费的 Ondi Scanner 使用。", "एक केबल निकालें, वापस लगाएँ, और Ondi लिख लेता है कि वह स्विच के किस पोर्ट की थी। अगला कौन सा है, बोलकर बताता है। मुफ़्त Ondi Scanner के साथ चलता है।")
t("Las herramientas, adentro de Ondi.", "The tools, inside Ondi.", "As ferramentas, dentro do Ondi.", "Les outils, dans Ondi.", "工具，就在 Ondi 里。", "उपकरण, Ondi के अंदर।")
t("Guardás en la cuenta, y lo que encontrás pasa al cliente.", "It’s saved to your account, and what you find goes to the customer’s site.", "Fica salvo na conta, e o que você encontra passa para o cliente.", "Tout est enregistré dans le compte, et ce que vous trouvez passe chez le client.", "保存到账户，发现的设备会归入对应客户。", "खाते में सहेजा जाता है, और जो मिलता है वह ग्राहक में जुड़ जाता है।")
t("La obra, revisada antes de irte", "The job, checked before you leave", "A obra, revisada antes de você sair", "Le chantier, vérifié avant de partir", "离场前，先把工程检查一遍", "जाने से पहले काम की जाँच")
t("Cada equipo con su luz: rojo, ámbar o verde, y qué hacer en cada caso. Solo mira: no entra a los equipos ni prueba contraseñas.", "Every device gets its light: red, amber or green, and what to do in each case. It only looks: it never logs in to devices or tries passwords.", "Cada equipamento com sua luz: vermelho, âmbar ou verde, e o que fazer em cada caso. Só olha: não entra nos equipamentos nem testa senhas.", "Chaque appareil a son voyant : rouge, orange ou vert, et quoi faire dans chaque cas. Il ne fait que regarder : il n’entre pas dans les appareils et n’essaie aucun mot de passe.", "每台设备都有指示灯：红、黄或绿，并说明该怎么处理。只查看：不登录设备，也不尝试密码。", "हर उपकरण की अपनी बत्ती: लाल, पीली या हरी, और हर मामले में क्या करना है। यह सिर्फ़ देखता है: उपकरणों में लॉग इन नहीं करता, पासवर्ड नहीं आज़माता।")
t("Lo que quedó inseguro", "What was left insecure", "O que ficou inseguro", "Ce qui n’est pas sécurisé", "不安全的地方", "जो असुरक्षित रह गया")
t("Cámaras con fallas conocidas de firmware, Telnet abierto, video sin contraseña y puertos que el router abrió a internet.", "Cameras with known firmware flaws, open Telnet, video without a password and ports the router opened to the internet.", "Câmeras com falhas conhecidas de firmware, Telnet aberto, vídeo sem senha e portas que o roteador abriu para a internet.", "Caméras avec des failles de firmware connues, Telnet ouvert, vidéo sans mot de passe et ports ouverts sur internet par le routeur.", "固件存在已知漏洞的摄像头、开放的 Telnet、无密码的视频流，以及路由器对外网开放的端口。", "फ़र्मवेयर की ज्ञात खामियों वाले कैमरे, खुला Telnet, बिना पासवर्ड का वीडियो और राउटर द्वारा इंटरनेट पर खोले गए पोर्ट।")
t("Lo que va a dar problemas", "What will cause trouble", "O que vai dar problema", "Ce qui va poser problème", "将来会出问题的地方", "जो आगे दिक़्क़त देगा")
t("IP repetidas, dos servidores DHCP, enlaces que quedaron lentos y errores en el cable.", "Duplicate IPs, two DHCP servers, links stuck at low speed and cable errors.", "IPs repetidos, dois servidores DHCP, enlaces que ficaram lentos e erros no cabo.", "IP en double, deux serveurs DHCP, liaisons restées lentes et erreurs de câble.", "重复的 IP、两个 DHCP 服务器、速率偏低的链路和线缆错误。", "दोहराए गए IP, दो DHCP सर्वर, धीमे रह गए लिंक और केबल की त्रुटियाँ।")
t("En qué boca está cada equipo", "Which port each device is on", "Em que porta está cada equipamento", "Sur quel port est chaque appareil", "每台设备接在哪个端口", "कौन सा उपकरण किस पोर्ट पर है")
t("Lee tus switches con una clave de solo lectura y te dice la boca, la VLAN y si le da PoE.", "It reads your switches with a read-only key and tells you the port, the VLAN and whether it gets PoE.", "Lê seus switches com uma chave só de leitura e mostra a porta, a VLAN e se recebe PoE.", "Il lit vos switches avec une clé en lecture seule et vous donne le port, le VLAN et si le PoE est fourni.", "用只读密钥读取交换机，告诉你端口、VLAN 以及是否供电（PoE）。", "सिर्फ़ पढ़ने वाली कुंजी से स्विच पढ़ता है और पोर्ट, VLAN और PoE मिल रहा है या नहीं, बताता है।")
t("Cámaras y grabadores Hikvision y Dahua, routers MikroTik, access points UniFi, switches, impresoras, NAS, compus y celulares. La marca sale de la MAC, con la lista oficial de fabricantes.", "Hikvision and Dahua cameras and recorders, MikroTik routers, UniFi access points, switches, printers, NAS, computers and phones. The brand comes from the MAC, using the official manufacturer list.", "Câmeras e gravadores Hikvision e Dahua, roteadores MikroTik, access points UniFi, switches, impressoras, NAS, computadores e celulares. A marca vem do MAC, com a lista oficial de fabricantes.", "Caméras et enregistreurs Hikvision et Dahua, routeurs MikroTik, points d’accès UniFi, switches, imprimantes, NAS, ordinateurs et téléphones. La marque vient de la MAC, avec la liste officielle des fabricants.", "海康和大华的摄像头与录像机、MikroTik 路由器、UniFi 接入点、交换机、打印机、NAS、电脑和手机。品牌依据官方厂商名单由 MAC 得出。", "Hikvision और Dahua के कैमरे और रिकॉर्डर, MikroTik राउटर, UniFi एक्सेस पॉइंट, स्विच, प्रिंटर, NAS, कंप्यूटर और फ़ोन। ब्रांड MAC से, निर्माताओं की आधिकारिक सूची के आधार पर।")
t("El escaneo queda en tu compu. A internet sale solo para dos cosas: bajar la lista oficial de fabricantes (IEEE) y ver si hay una versión nueva.", "The scan stays on your computer. It only goes online for two things: downloading the official manufacturer list (IEEE) and checking for a new version.", "A varredura fica no seu computador. Só acessa a internet para duas coisas: baixar a lista oficial de fabricantes (IEEE) e ver se há uma versão nova.", "L’analyse reste sur votre ordinateur. Il ne va sur internet que pour deux choses : télécharger la liste officielle des fabricants (IEEE) et voir s’il existe une nouvelle version.", "扫描结果只留在你的电脑上。仅在两种情况下联网：下载官方厂商名单（IEEE）和检查新版本。", "स्कैन आपके कंप्यूटर पर ही रहता है। इंटरनेट सिर्फ़ दो कामों के लिए: निर्माताओं की आधिकारिक सूची (IEEE) डाउनलोड करना और नया संस्करण देखना।")
t("Ondi Scanner es el escáner de red gratis de Ondi, para Windows, Mac y Linux. Corre solo en tu computadora:", "Ondi Scanner is Ondi’s free network scanner, for Windows, Mac and Linux. It runs only on your computer:", "O Ondi Scanner é o scanner de rede grátis do Ondi, para Windows, Mac e Linux. Roda só no seu computador:", "Ondi Scanner est le scanner réseau gratuit d’Ondi, pour Windows, Mac et Linux. Il ne s’exécute que sur votre ordinateur :", "Ondi Scanner 是 Ondi 的免费网络扫描器，支持 Windows、Mac 和 Linux。只在你的电脑上运行：", "Ondi Scanner, Ondi का मुफ़्त नेटवर्क स्कैनर है, Windows, Mac और Linux के लिए। यह सिर्फ़ आपके कंप्यूटर पर चलता है:")
t("Ondi con la maqueta de un parque de ejemplo a pantalla completa: los equipos con su estado, las fibras iluminadas y la línea de tiempo del día", "Ondi with the 3D model of a sample park in full screen: devices with their status, lit fiber runs and the day’s timeline", "Ondi com a maquete de um parque de exemplo em tela cheia: os equipamentos com seu estado, as fibras iluminadas e a linha do tempo do dia", "Ondi avec la maquette d’un parc d’exemple en plein écran : appareils avec leur état, fibres éclairées et ligne de temps du jour", "Ondi 全屏显示示例园区模型：设备状态、发光的光纤和当天的时间线", "पूरी स्क्रीन पर उदाहरण पार्क का मॉडल: उपकरणों की स्थिति, रोशन फ़ाइबर और दिन की टाइमलाइन")
t("Los racks que propone Ondi para una red de ejemplo: cada switch con sus bocas de colores según lo que reconoció", "The racks Ondi proposes for a sample network: each switch with its ports colored by what it recognized", "Os racks que o Ondi propõe para uma rede de exemplo: cada switch com as portas coloridas conforme o que reconheceu", "Les baies proposées par Ondi pour un réseau d’exemple : chaque switch avec ses ports colorés selon ce qui a été reconnu", "Ondi 为示例网络建议的机柜：每台交换机的端口按识别结果着色", "उदाहरण नेटवर्क के लिए सुझाए गए रैक: हर स्विच के पोर्ट पहचान के अनुसार रंगे हुए")
t("Ondi relevando una patchera de ejemplo: pide desenchufar la boca y anota el cable que la une con el switch", "Ondi mapping a sample patch panel: it asks you to unplug the port and records the cable to the switch", "Ondi mapeando um patch panel de exemplo: pede para desconectar a porta e anota o cabo até o switch", "Ondi relevant un panneau d’exemple : il demande de débrancher le port et note le câble vers le switch", "Ondi 梳理示例配线架：提示拔下端口，并记录到交换机的网线", "उदाहरण पैच पैनल का मैप: पोर्ट निकालने को कहता है और स्विच तक की केबल दर्ज करता है")
t("Ondi Scanner con 267 equipos de una red de ejemplo, la revisión con sus luces y la ficha de una cámara: en qué boca del switch está, su VLAN y sus servicios", "Ondi Scanner with 267 devices on a sample network, the check with its lights and a camera’s details: switch port, VLAN and services", "Ondi Scanner com 267 equipamentos de uma rede de exemplo, a revisão com suas luzes e a ficha de uma câmera: porta do switch, VLAN e serviços", "Ondi Scanner avec 267 appareils d’un réseau d’exemple, la vérification avec ses voyants et la fiche d’une caméra : port du switch, VLAN et services", "Ondi Scanner 显示示例网络的 267 台设备、检查指示灯和一台摄像头的详情：交换机端口、VLAN 和服务", "उदाहरण नेटवर्क के 267 उपकरण, बत्तियों वाली जाँच और एक कैमरे का विवरण: स्विच पोर्ट, VLAN और सेवाएँ")
# y se borra de los diccionarios toda frase de origen («hecho en …», «… en Uruguay»): ninguna página las usa ya
VIEJA = re.compile(r'[Hh]echo en |en Uruguay')
# las que estaban mal y se corrigen aunque ya estén (el resto, si ya estaba, no se toca)
CORRIGE = {"Bajar: un día en tu empresa", "Bajar: una noche en un parque logístico", "Bajar: una semana con Kliva", "WhatsApp de Barraca Norte"}

if __name__ == '__main__':
    raiz = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'i18n', 'web')
    ver = '--ver' in sys.argv
    for i, l in enumerate(['en', 'pt', 'fr', 'zh', 'hi']):
        f = os.path.join(raiz, l + '.json'); j = json.load(open(f, encoding='utf-8')); d = j.setdefault('t', {}); n = 0; otros = []
        for es, tr in T.items():
            if es in d and es not in CORRIGE:
                if d[es] != tr[i]: otros.append(es)
                continue
            if d.get(es) != tr[i]: d[es] = tr[i]; n += 1
        for es in [k for k in d if VIEJA.search(k)]: d.pop(es); n += 1
        if n and not ver: open(f, 'w', encoding='utf-8').write(json.dumps(j, ensure_ascii=False, separators=(',', ':')))
        print(l, ('faltan ' if ver else 'sumadas ') + str(n), '· ya estaban con otra traducción (quedan como estaban): ' + str(len(otros)))
        if ver or '--otros' in sys.argv:
            for es in otros: print('   ', es, '→', d[es])
