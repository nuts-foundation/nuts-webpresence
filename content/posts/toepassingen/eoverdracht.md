---
title: "eOverdracht"
excerpt: "Met eOverdracht dragen zorgprofessionals de verpleegkundige gegevens van een cliënt digitaal en veilig over aan een andere zorgorganisatie, bijvoorbeeld een ziekenhuis, een thuiszorgorganisatie, een verpleeghuis of een organisatie in de gehandicaptenzorg. Zo is daar bekend welke zorg nodig is. Iedereen werkt daarbij in het eigen systeem."
---
## Probleem en oplossing

Wie uit het ziekenhuis komt en thuis verder zorg krijgt, heeft ineens met een andere zorgorganisatie te maken. In het ziekenhuis is bekend welke verpleegkundige zorg nodig is. De wijkverpleegkundige moet dat nog horen, want die werkt in een ander dossier.

En dan begint soms het bellen, navragen en overtypen. De informatie komt te laat of er ontbreekt iets. Intussen vertelt de cliënt hetzelfde verhaal nog een keer.

### Oplossing

Gaat een cliënt naar een andere zorgorganisatie, dan hebben verpleegkundigen en verzorgenden daar actuele gegevens nodig die relevant zijn voor de zorg. Met eOverdracht gaan die gegevens volgens gezamenlijke afspraken van het systeem van de verzendende organisatie naar dat van de ontvangende organisatie. Dat voorkomt onnodig overtypen en helpt om de zorg veilig te laten doorlopen.

Neem een cliënt die uit het ziekenhuis naar huis gaat en daar thuiszorg krijgt. De verpleegkundige in het ziekenhuis maakt de overdracht met gegevens die al in het dossier staan. De wijkverpleegkundige ziet die gegevens in het eigen systeem en weet welke zorg de cliënt nodig heeft.

Dat werkt ook als de organisaties verschillende software gebruiken. Wel moeten hun systemen dezelfde landelijke afspraken ondersteunen: de informatiestandaard eOverdracht. Daarin staat welke verpleegkundige gegevens worden vastgelegd en overgedragen, en hoe het andere systeem die verwerkt. Zo is de kans kleiner dat er iets ontbreekt of dubbel wordt vastgelegd.

De toepassing is er voor (transfer)verpleegkundigen, verzorgenden en andere zorgprofessionals die verpleegkundige zorg overdragen of overnemen. Verschillende soorten zorgorganisaties kunnen eOverdracht gebruiken:

- ziekenhuizen;
- verpleeg- en verzorgingshuizen;
- thuiszorgorganisaties;
- organisaties in de gehandicaptenzorg;
- andere zorgaanbieders.

De uitrol vindt nu vooral plaats tussen ziekenhuizen en organisaties voor verpleging, verzorging en thuiszorg (VVT).

### Praktijkervaring

eOverdracht wordt in de praktijk gebruikt, in verschillende regio's en met software van verschillende leveranciers, waaronder Ecare, Gerimedica, Nedap Healthcare en SDB Groep. Niet elke leverancier die eOverdracht ondersteunt, is deelnemer aan het Nuts-netwerk. Wat er mogelijk is, verschilt dus per leverancier.

Wil je weten of jouw softwareleverancier is aangesloten? Vraag het na. [Deze vragen](#sectie-vraag-je-leverancier) kun je daarvoor gebruiken.

Benieuwd of er in jouw regio al organisaties mee bezig zijn? Kijk bij de [lopende projecten](https://www.samenwerkenaaneoverdracht.nl/lopende-projecten/) op Samen werken aan eOverdracht.

## Wat het oplevert

- **Voor de cliënt:** de zorg loopt beter door als een andere zorgorganisatie die overneemt. De cliënt hoeft minder vaak hetzelfde verhaal te vertellen.
- **Voor verpleegkundigen en verzorgenden:** relevante informatie is sneller en beter beschikbaar. Ze hoeven minder over te typen en na te bellen, en houden meer tijd over voor zorg.
- **Voor zorgorganisaties en softwareleveranciers:** iedereen werkt met dezelfde taal en dezelfde technische afspraken. Dat maakt het makkelijker om gegevens opnieuw te gebruiken en met meer partijen samen te werken.

## Wat het doet

- Stelt de verpleegkundige overdracht samen met gegevens die al in het eigen elektronisch patiëntendossier (EPD) of elektronisch cliëntdossier (ECD) staan.
- Geeft die gegevens een vaste indeling, volgens landelijke afspraken. Zo begrijpt het andere systeem ze ook.
- Maakt de overdracht beschikbaar in het systeem van de ontvangende organisatie, voor de zorgprofessionals die bij de cliënt betrokken zijn.
- Werkt tussen verschillende organisaties en softwareleveranciers, als hun systemen en aansluitingen de afgesproken standaarden ondersteunen.

Nog niet alle verpleegkundige gegevens kunnen met eOverdracht worden overgedragen. Er is begonnen met een vaste basis, de minimale eOverdracht. Stap voor stap komen er gegevens bij, bijvoorbeeld over wat een cliënt zelf nog kan, zoals wassen en aankleden.

**Wat dit níét is:** een vervanging van het oordeel van de zorgprofessional. Die kijkt nog steeds zelf of de overdracht compleet is en past bij de cliënt. Ook komen de gegevens niet altijd automatisch in het dossier terecht. Dat verschilt per systeem en versie, en hangt af van hoe goed ze zijn vastgelegd.

## Hoe het werkt

Stel, een cliënt gaat morgen uit het ziekenhuis naar huis en krijgt daar thuiszorg. De overdracht gaat dan in vier stappen:

- **Klaarzetten** — de verpleegkundige in het ziekenhuis zet de overdracht klaar in het EPD.
- **Melding** — het ECD van de thuiszorg krijgt een melding. Daarin staan nog geen persoonsgegevens, alleen dat er iets klaarstaat.
- **Ophalen** — pas daarna haalt het ECD de gegevens op bij het ziekenhuis. Deze werkwijze, eerst een melding en dan ophalen, heet *notified pull*.
- **Overnemen** — de wijkverpleegkundige leest de overdracht, controleert of alles klopt en neemt de zorg over.

Tussen een ziekenhuis en een VVT-organisatie zit vaak een tussenpartij (broker) die de overdracht ondersteunt, zoals Point of ZorgDomein.

Dit is één voorbeeld. Ook andere zorgorganisaties kunnen op deze manier een overdracht versturen en ontvangen.

## Rol van Nuts

Kan iedereen die gegevens dan zomaar ophalen? Nee. Het systeem van het ziekenhuis moet eerst weten wie erom vraagt en of die partij ze mag krijgen. Nuts is daarvoor de open, decentrale vertrouwenslaag. Bij eOverdracht zorgt Nuts voor twee dingen:

- **Vinden:** systemen zien welke organisaties meedoen, waar de melding naartoe moet en waar ze de overdracht kunnen ophalen.
- **Vertrouwen:** systemen controleren met wie ze gegevens uitwisselen en of die partij toegang mag krijgen. Dat werkt ook tussen systemen van verschillende leveranciers.

De zorggegevens zelf gaan niet door de Nuts-nodes, de software die dit vertrouwen regelt, maar van het ene systeem naar het andere, eventueel via een tussenpartij. Dat gebeurt met HL7 FHIR, een internationale standaard voor het uitwisselen van zorggegevens.

Welke gegevens worden overgedragen, bepaalt Nuts niet. Dat staat in de informatiestandaard. Beroepsvereniging V&VN is daarvan inhoudelijk eigenaar en Nictiz beheert de standaard. Als Toepassing op Nuts gebruikt eOverdracht daarnaast de Nuts-specificatie, met de afspraken die partijen samen hebben gemaakt. Daarin staat precies hoe systemen elkaar herkennen, toegang geven en berichten afhandelen.

De informatiestandaard bepaalt wát er wordt overgedragen, maar niet via welk netwerk dat gebeurt. Nuts is daarvoor een van de mogelijkheden. Softwareleveranciers voor de VVT kiezen voor Nuts, maar andere leveranciers kunnen een andere oplossing gebruiken. Vraag daarom vooraf aan je leverancier en je samenwerkingspartners of hun systemen met elkaar kunnen uitwisselen.

## Privacy

Een overdracht bevat de verpleegkundige gegevens die nodig zijn om de zorg over te nemen. Welke dat zijn, staat in de informatiestandaard. De ontvangende zorgorganisatie krijgt alleen toegang tot de gegevens van deze overdracht. Is die afgerond, dan trekt de verzendende zorgorganisatie die toegang weer in.

Op welke wettelijke grondslag gegevens worden gedeeld, verschilt per uitwisseling. Zorgorganisaties beoordelen dat zelf. Ze kijken naar het beroepsgeheim, informeren de cliënt en gaan na of toestemming nodig is.

Een technische koppeling alleen is dus niet genoeg. Zorgorganisaties spreken ook met elkaar af wie waarvoor verantwoordelijk is, wie toegang krijgt en hoe de gegevens worden beveiligd.

## Vraag je leverancier

Werk je in de zorg en wil je eOverdracht gebruiken? De softwareleverancier van je organisatie weet wat er mogelijk is. Stel je leverancier deze vragen.

> Ondersteunt jullie software de Toepassing op Nuts eOverdracht? Zo niet, staat dit op de planning?

> Welke versie van eOverdracht ondersteunen jullie, en zijn jullie daarvoor gekwalificeerd?

> Kunnen wij met jullie software overdrachten verzenden én ontvangen?

## Wil je met je regio aanhaken?

Begin bij de overdracht zelf, niet bij de techniek. Hoe gaat het nu, met welke partners en systemen, en waar loopt het vast? Stel een projectleider aan en vorm een werkgroep met zorgprofessionals. Betrek ook het bestuur, ICT, informatiebeveiliging en je softwareleveranciers. Stem met je partners en leveranciers af welke uitwisseling mogelijk is, en maak afspraken over het overdrachtsproces en de kwaliteit van de gegevens. En houd genoeg tijd en budget vrij, ook om te testen en collega's te scholen.

Je hoeft het niet alleen uit te zoeken. Op [Samen werken aan eOverdracht](https://www.samenwerkenaaneoverdracht.nl/) vind je een zelfscan, stappenplannen, e-learning en praktijkverhalen. Bureau eOverdracht begeleidt bij de implementatie: [eoverdracht@ictu.nl](mailto:eoverdracht@ictu.nl).

## Links & contact

- **Informatiestandaard eOverdracht (Nictiz):** [Landingspagina Verpleegkundige Zorg](https://informatiestandaarden.nictiz.nl/wiki/Landingspagina_Verpleegkundige_Zorg) — actuele versie, specificaties en kwalificatie
- **Programma eOverdracht (Nictiz):** [Programma eOverdracht](https://www.nictiz.nl/programmas/eoverdracht/) — achtergrond
- **Leveranciersspecificatie eOverdracht (GitBook):** [Leveranciersspecificatie](https://nuts-foundation.gitbook.io/bolts/eoverdracht/leveranciersspecificatie) — technische afspraken, voor softwareleveranciers
- **Contact:** Kring Toepassingen
- **Contactpersoon:** Arjo Rozeboom (coördinator eOverdracht)
- **Laatst bijgewerkt:** 30 december 2026
