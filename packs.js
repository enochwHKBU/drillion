/* Built-in packs. Each answer list is ordered MOST familiar -> LEAST familiar; tiers are assigned from that order.
   "a|b" gives aliases. */
(function (root) {
  const P = (text, list) => ({ text, list });
  const PACKS = [
    {
      id: 'ocean', emoji: '🐙', name: 'Ocean Life', blurb: 'Creatures of the sea, from clownfish to the abyss.',
      prompts: [
        P('Name a marine mammal', `Dolphin
Whale|Whales
Seal
Orca|Killer whale
Sea lion
Walrus
Manatee|Sea cow
Otter|Sea otter
Humpback whale
Blue whale
Narwhal
Beluga|Beluga whale
Porpoise
Harbor seal
Sperm whale
Dugong
Elephant seal
Leopard seal
Fur seal
Minke whale
Bowhead whale
Right whale
Sei whale
Fin whale
Gray whale|Grey whale
Pilot whale
Spinner dolphin
Hourglass dolphin
Amazon river dolphin|Boto
Baiji
Vaquita
Cuvier's beaked whale|Goose-beaked whale
Hooker's sea lion
Ross seal
Crabeater seal
Bearded seal
Ribbon seal
Caspian seal
Steller's sea lion
Pygmy right whale
Dall's porpoise
Irrawaddy dolphin
Franciscana
Spade-toothed whale
Longman's beaked whale|Tropical bottlenose whale`),
        P('Name a type of shark', `Great white shark|Great white
Hammerhead|Hammerhead shark
Tiger shark
Bull shark
Whale shark
Nurse shark
Mako|Mako shark
Blacktip shark|Blacktip reef shark
Thresher shark
Lemon shark
Basking shark
Goblin shark
Megamouth shark|Megamouth
Greenland shark
Cookiecutter shark
Wobbegong
Angel shark
Zebra shark|Leopard shark
Epaulette shark
Bonnethead
Porbeagle
Sand tiger shark|Grey nurse shark
Frilled shark
Sixgill shark
Port Jackson shark
Horn shark
Carpet shark
Silky shark
Blue shark
Dusky shark
Spinner shark
Oceanic whitetip|Oceanic whitetip shark
Bamboo shark
Catshark
Smalltooth sand tiger
Crocodile shark
Lantern shark
Kitefin shark
Pocket shark
Ghost shark|Chimaera
Prickly dogfish
Gulper shark
Viper dogfish
Megachasma`),
        P('Name a cephalopod', `Octopus
Squid
Cuttlefish
Nautilus
Giant squid
Blue-ringed octopus
Colossal squid
Humboldt squid|Jumbo squid
Vampire squid
Dumbo octopus
Mimic octopus
Giant Pacific octopus
Common octopus
Bobtail squid|Hawaiian bobtail squid
Argonaut|Paper nautilus
Firefly squid
Flamboyant cuttlefish
Glass squid
Cock-eyed squid
Bigfin squid
Ram's horn squid|Spirula
Pygmy squid
Bathyteuthis
Cirrate octopus
Blanket octopus
Wunderpus
Coconut octopus
Atlantic longfin squid
Opalescent inshore squid
Caribbean reef squid
Day octopus
Starry night octopus
Hummingbird bobtail squid
Cranchiid
Chambered nautilus
Pharaoh cuttlefish
Broadclub cuttlefish
Bandensis
Piglet squid
Seven-arm octopus
Japanese flying squid
Mastigoteuthis
Grimpoteuthis
Vampyroteuthis`),
        P('Name a coral reef fish', `Clownfish|Anemonefish|Nemo
Blue tang|Dory
Angelfish
Butterflyfish
Parrotfish
Damselfish
Triggerfish
Lionfish
Pufferfish|Blowfish
Moray eel
Seahorse
Wrasse
Surgeonfish
Cleaner wrasse
Moorish idol
Boxfish|Cowfish
Goby
Blenny
Batfish
Hawkfish
Grouper
Squirrelfish
Cardinalfish
Scorpionfish
Stonefish
Flame angelfish
Mandarinfish|Mandarin dragonet
Harlequin tuskfish
Longnose butterflyfish
Emperor angelfish
Royal gramma
Yellow tang
Sailfin tang
Foxface rabbitfish
Snowflake eel
Dottyback
Fairy basslet
Anthias
Jawfish
Pipefish
Ghost pipefish
Frogfish
Leaf scorpionfish
Sailfin blenny
Redlip blenny
Tilefish
Triplefin
Dragonet
Shrimpgoby`),
        P('Name a deep sea creature', `Anglerfish
Giant squid
Vampire squid
Viperfish
Gulper eel
Fangtooth
Dumbo octopus
Giant isopod
Tube worm|Giant tube worm
Hagfish
Barreleye
Goblin shark
Colossal squid
Sea pig
Lanternfish
Dragonfish
Yeti crab
Blobfish
Oarfish
Hatchetfish
Frilled shark
Sea cucumber
Glass squid
Siphonophore
Cookiecutter shark
Black swallower
Coffinfish
Tripod fish
Ghost shark
Pacific footballfish
Snaggletooth
Sloane's viperfish
Pelican eel
Bobbit worm
Zombie worm|Osedax
Scaly-foot gastropod|Scaly foot snail
Pompeii worm
Hairy hermit crab
Dinner plate jellyfish
Telescope octopus
Bristlemouth
Rattail|Grenadier
Cusk-eel
Grimalditeuthis
Ceratioid
Vampyroteuthis infernalis
Typhlonus`),
      ],
    },
    {
      id: 'beach', emoji: '🏖️', name: 'Shore & Seaside', blurb: 'Shells, tides, boats and sandy things.',
      prompts: [
        P('Name a type of seashell or mollusk', `Clam
Oyster
Scallop
Mussel
Conch
Snail
Cowrie
Abalone
Whelk
Cockle
Limpet
Periwinkle
Nautilus
Sand dollar
Murex
Razor clam
Tulip shell
Moon snail
Olive shell
Cone snail
Auger
Top shell
Chiton
Geoduck
Quahog
Tellin
Turban shell
Sundial shell
Triton's trumpet
Jingle shell
Ark shell
Coquina
Whelk egg case
Lightning whelk
Angel wing
Spiny jewel box
Pen shell
Slipper shell
Cup-and-saucer shell
Violet snail
Wentletrap
Lion's paw scallop
Paper nautilus
Elephant tusk shell
Teredo`),
        P('Name a kind of boat or ship', `Sailboat
Yacht
Canoe
Kayak
Ferry
Cruise ship
Rowboat
Tugboat
Submarine
Catamaran
Speedboat
Gondola
Raft
Dinghy
Trawler
Schooner
Galleon
Clipper
Barge
Junk
Dhow
Longship
Frigate
Ketch
Sloop
Brigantine
Lugger
Coracle
Outrigger
Pinnace
Caravel
Xebec
Felucca
Cog
Carrack
Trimaran
Umiak
Pirogue
Skiff
Hovercraft
Punt
Bumboat
Cutter
Lighter
Whaleback
Bilander
Snow
Hulk
Pram`),
      ],
    },
    {
      id: 'inorganic', emoji: '⚗️', name: 'Inorganic Chemistry', blurb: 'Elements, metals, acids, salts and gases.',
      prompts: [
        P('Name a chemical element', `Oxygen
Hydrogen
Carbon
Gold
Iron
Helium
Nitrogen
Silver
Copper
Sodium
Calcium
Uranium
Chlorine
Mercury
Lead
Zinc
Aluminium|Aluminum
Silicon
Neon
Sulfur|Sulphur
Potassium
Platinum
Tin
Lithium
Phosphorus
Magnesium
Titanium
Nickel
Argon
Fluorine
Iodine
Plutonium
Radium
Tungsten
Cobalt
Chromium|Chrome
Boron
Arsenic
Krypton
Xenon
Radon
Bromine
Manganese
Zirconium
Cadmium
Beryllium
Barium
Strontium
Gallium
Germanium
Antimony
Bismuth
Selenium
Tellurium
Caesium|Cesium
Rubidium
Francium
Polonium
Palladium
Rhodium
Iridium
Osmium
Ruthenium
Molybdenum
Vanadium
Scandium
Yttrium
Niobium
Tantalum
Hafnium
Rhenium
Indium
Thallium
Cerium
Neodymium
Lanthanum
Europium
Gadolinium
Terbium
Dysprosium
Holmium
Erbium
Thulium
Ytterbium
Lutetium
Praseodymium
Samarium
Promethium
Actinium
Thorium
Protactinium
Neptunium
Americium
Curium
Berkelium
Californium
Einsteinium
Fermium
Mendelevium
Nobelium
Lawrencium
Technetium
Astatine
Oganesson
Tennessine
Livermorium
Flerovium
Copernicium`),
        P('Name a metal', `Gold
Silver
Iron
Copper
Aluminium|Aluminum
Steel
Lead
Zinc
Tin
Platinum
Titanium
Nickel
Brass
Bronze
Mercury
Lithium
Sodium
Magnesium
Tungsten
Chromium
Cobalt
Uranium
Potassium
Calcium
Palladium
Pewter
Cadmium
Gallium
Bismuth
Rhodium
Iridium
Osmium
Tantalum
Zirconium
Vanadium
Manganese
Beryllium
Molybdenum
Antimony
Indium
Hafnium
Rhenium
Neodymium
Scandium`),
        P('Name an acid', `Hydrochloric acid|HCl
Sulfuric acid|Sulphuric acid|H2SO4
Nitric acid|HNO3
Citric acid
Acetic acid|Vinegar
Carbonic acid
Phosphoric acid
Lactic acid
Formic acid
Ascorbic acid|Vitamin C
Hydrofluoric acid|HF
Boric acid
Oxalic acid
Tartaric acid
Malic acid
Benzoic acid
Salicylic acid
Folic acid
Amino acid
Stearic acid
Uric acid
Tannic acid
Fluoroantimonic acid
Perchloric acid
Hydrobromic acid
Hydroiodic acid
Chromic acid
Sulfurous acid
Nitrous acid
Hypochlorous acid
Chloric acid
Hydrocyanic acid|Prussic acid
Butyric acid
Propionic acid
Carbolic acid|Phenol
Deoxyribonucleic acid|DNA
Hyaluronic acid
Glycolic acid
Succinic acid
Fumaric acid`),
        P('Name a salt or ionic compound', `Table salt|Sodium chloride|NaCl
Baking soda|Sodium bicarbonate
Epsom salt|Magnesium sulfate
Limestone|Calcium carbonate|Chalk
Potassium chloride
Plaster of Paris|Calcium sulfate|Gypsum
Washing soda|Sodium carbonate
Lye|Sodium hydroxide|Caustic soda
Saltpeter|Potassium nitrate|Saltpetre
Borax
Silver nitrate
Copper sulfate|Blue vitriol
Calcium chloride
Ammonium nitrate
Potassium permanganate
Lithium carbonate
Magnesium oxide
Zinc oxide
Rust|Iron oxide
Titanium dioxide
Calcium oxide|Quicklime
Sodium fluoride
Potassium iodide
Barium sulfate
Potassium hydroxide|Caustic potash
Sodium nitrate
Lead acetate
Cesium chloride
Silver chloride
Potassium dichromate
Sodium thiosulfate
Ammonium chloride|Sal ammoniac
Mercury sulfide|Cinnabar
Iron pyrite|Fool's gold
Cobalt chloride
Potassium cyanide
Sodium cyanide
Strontium nitrate
Alum|Potassium alum
Fluorite|Calcium fluoride`),
        P('Name a gas at room temperature', `Oxygen
Hydrogen
Nitrogen
Helium
Carbon dioxide|CO2
Methane
Carbon monoxide|CO
Neon
Argon
Chlorine
Ozone
Ammonia
Propane
Butane
Steam|Water vapor
Fluorine
Krypton
Xenon
Radon
Nitrous oxide|Laughing gas
Hydrogen sulfide
Sulfur dioxide
Nitrogen dioxide
Ethylene|Ethene
Acetylene|Ethyne
Hydrogen chloride
Natural gas
Phosphine
Silane
Arsine
Diborane
Sulfur hexafluoride
Nitric oxide
Hydrogen cyanide
Phosgene
Chlorine dioxide
Ethane
Formaldehyde
Dimethyl ether`),
      ],
    },
    {
      id: 'organic', emoji: '🧪', name: 'Organic Chemistry', blurb: 'Carbon compounds, functional groups, drugs and sugars.',
      prompts: [
        P('Name a functional group', `Alcohol|Hydroxyl
Carboxylic acid|Carboxyl
Amine|Amino
Ketone
Aldehyde
Ester
Ether
Alkene
Alkyne
Amide
Benzene ring|Phenyl
Halide|Alkyl halide
Nitro
Thiol|Sulfhydryl|Mercaptan
Nitrile|Cyano
Carbonyl
Alkyl
Acyl chloride|Acid chloride
Anhydride|Acid anhydride
Phenol
Epoxide
Imine
Azo
Sulfide|Thioether
Phosphate
Sulfoxide
Peroxide
Hydrazine
Isocyanate
Carbamate
Oxime
Acetal
Sulfonic acid
Enol
Lactone
Lactam`),
        P('Name an alkane or simple hydrocarbon', `Methane
Ethane
Propane
Butane
Pentane
Hexane
Octane
Benzene
Ethylene|Ethene
Acetylene|Ethyne
Toluene
Heptane
Decane
Cyclohexane
Propene|Propylene
Isobutane
Naphthalene
Styrene
Xylene
Nonane
Cyclopropane
Butadiene
Isoprene
Anthracene
Isooctane
Dodecane
Cyclopentane
Butene
Pentene
Hexene
Cyclobutane
Phenanthrene
Adamantane
Buckminsterfullerene|Buckyball|C60
Pyrene
Cubane
Undecane
Eicosane
Norbornane
Decalin`),
        P('Name a sugar or carbohydrate', `Glucose
Sucrose
Fructose
Lactose
Starch
Cellulose
Maltose
Galactose
Glycogen
Dextrose
Ribose
Deoxyribose
Sorbitol
Xylitol
Chitin
Trehalose
Mannose
Xylose
Amylose
Amylopectin
Raffinose
Cellobiose
Arabinose
Maltodextrin
Inulin
Pectin
Mannitol
Erythritol
Fucose
Sialic acid
Dextran
Agarose
Heparin
Hyaluronan
Stachyose
Isomaltose
Melibiose
Lyxose
Tagatose
Sedoheptulose`),
        P('Name an organic compound found in medicine or everyday life', `Aspirin|Acetylsalicylic acid
Caffeine
Ethanol|Alcohol
Paracetamol|Acetaminophen|Tylenol
Ibuprofen
Penicillin
Nicotine
Morphine
Glucose
Acetone
Vinegar|Acetic acid
Urea
Cholesterol
Formaldehyde
Menthol
Vanillin
Chloroform
Methanol
Insulin
Testosterone
Estrogen
Adrenaline|Epinephrine
Dopamine
Serotonin
Cocaine
Codeine
Quinine
Capsaicin
Limonene
Camphor
Glycerol|Glycerine
Ethylene glycol
Benzaldehyde
Salicylic acid
Taxol|Paclitaxel
Warfarin
Diazepam|Valium
Lidocaine
Atropine
Strychnine
THC|Tetrahydrocannabinol
Melatonin
Oxytocin
Cortisol
Progesterone
Fentanyl
Lysergic acid diethylamide|LSD
Psilocybin
Mescaline
Aniline`),
        P('Name an organic reaction or named reaction', `Combustion
Hydrolysis
Esterification|Fischer esterification
Polymerization|Polymerisation
Oxidation
Reduction
Hydrogenation
Substitution
Elimination
Addition
Saponification
Fermentation
Grignard reaction
Diels-Alder reaction|Diels Alder
Friedel-Crafts reaction|Friedel Crafts
Aldol condensation|Aldol reaction
Wittig reaction
Cracking
Halogenation
Dehydration
SN1
SN2
E1
E2
Claisen condensation
Cannizzaro reaction
Williamson ether synthesis
Michael addition
Diazotization
Hofmann elimination
Sandmeyer reaction
Suzuki coupling|Suzuki reaction
Heck reaction
Birch reduction
Baeyer-Villiger oxidation
Clemmensen reduction
Wolff-Kishner reduction
Beckmann rearrangement
Claisen rearrangement
Cope rearrangement
Hofmann rearrangement
Swern oxidation
Mannich reaction
Stille coupling
Sonogashira coupling`),
      ],
    },
    {
      id: 'countries', emoji: '🌍', name: 'Countries & Fun Facts', blurb: 'Flags, capitals, landmarks, food and trivia from around the world.',
      prompts: [
        P('Name a country', `United States|USA|America|United States of America|US
China
India
Japan
Germany
France
United Kingdom|UK|Britain|Great Britain|England
Italy
Spain
Canada
Australia
Brazil
Mexico
Russia
South Korea|Korea
Egypt
Greece
Turkey
Argentina
Sweden
Norway
Netherlands|Holland
Switzerland
Ireland
Portugal
Thailand
Vietnam
Indonesia
Philippines
South Africa
Nigeria
Kenya
Morocco
Peru
Chile
Colombia
Cuba
Poland
Ukraine
Denmark
Finland
Iceland
Israel
Saudi Arabia
Iran
Iraq
Pakistan
Bangladesh
New Zealand
Belgium
Austria
Hungary
Czech Republic|Czechia
Romania
Croatia
Jamaica
Singapore
Malaysia
Nepal
Ethiopia
Ghana
Tanzania
Madagascar
Venezuela
Ecuador
Bolivia
Mongolia
Kazakhstan
Afghanistan
Bhutan
Luxembourg
Malta
Monaco
Liechtenstein
San Marino
Vatican City|Vatican
Andorra
Tuvalu
Nauru
Palau
Kiribati
Eswatini|Swaziland
Djibouti
Burkina Faso
Suriname
Comoros
Vanuatu
Lesotho
Tajikistan
Turkmenistan
Kyrgyzstan
Brunei
Timor-Leste|East Timor`),
        P('Name a world capital city', `Paris
London
Tokyo
Rome
Washington D.C.|Washington DC|Washington
Berlin
Madrid
Moscow
Beijing
Cairo
Canberra
Ottawa
Athens
Vienna
Dublin
Lisbon
Amsterdam
Stockholm
Oslo
Copenhagen
Helsinki
Bangkok
Seoul
New Delhi|Delhi
Mexico City
Buenos Aires
Brasilia
Lima
Bogota
Havana
Nairobi
Pretoria|Cape Town
Warsaw
Prague
Budapest
Bern|Berne
Brussels
Reykjavik
Jakarta
Hanoi
Manila
Kuala Lumpur
Wellington
Tehran
Baghdad
Ankara
Kabul
Islamabad
Kathmandu
Ulaanbaatar|Ulan Bator
Addis Ababa
Accra
Abuja
Dakar
Rabat
Tunis
Lusaka
Harare
Kampala
Antananarivo
Thimphu
Vientiane
Phnom Penh
Naypyidaw
Tbilisi
Yerevan
Baku
Tashkent
Astana
Bishkek
Dushanbe
Ashgabat
Valletta
Vaduz
San Marino
Andorra la Vella
Port Moresby
Suva
Apia
Nuku'alofa
Funafuti
Ngerulmud
Yaren
Tarawa
Majuro
Moroni
Victoria
Paramaribo
Georgetown
Asuncion
Montevideo`),
        P('Name a famous world landmark', `Eiffel Tower
Statue of Liberty
Great Wall of China|Great Wall
Pyramids of Giza|Pyramids|Great Pyramid
Colosseum
Taj Mahal
Big Ben
Machu Picchu
Sydney Opera House
Christ the Redeemer
Stonehenge
Leaning Tower of Pisa|Tower of Pisa
Acropolis|Parthenon
Mount Rushmore
Golden Gate Bridge
Buckingham Palace
Petra
Angkor Wat
Sagrada Familia
Burj Khalifa
Niagara Falls
Mount Fuji
Grand Canyon
Brandenburg Gate
Kremlin|Red Square|Saint Basil's Cathedral
Tower Bridge
Space Needle
Forbidden City
Easter Island|Moai
Chichen Itza
Uluru|Ayers Rock
Victoria Falls
Table Mountain
Neuschwanstein Castle
Mont Saint-Michel
Alhambra
Hagia Sophia
Blue Mosque
Sphinx|Great Sphinx
Arc de Triomphe
Louvre
Versailles
CN Tower
Empire State Building
Kinkaku-ji|Golden Pavilion
Borobudur
Cliffs of Moher
Giant's Causeway
Little Mermaid
Atomium
Ha Long Bay
Matterhorn
Trevi Fountain
Tiger's Nest|Paro Taktsang
Moeraki Boulders
Salar de Uyuni
Meteora
Cappadocia
Pamukkale`),
        P('Name a national dish or food tied to a country', `Pizza
Sushi
Tacos|Taco
Pasta
Hamburger|Burger
Fish and chips
Paella
Croissant
Curry
Kimchi
Pad Thai
Ramen
Dim sum
Peking duck
Pho
Hummus
Falafel
Kebab|Doner kebab
Moussaka
Goulash
Bratwurst
Pierogi
Borscht
Poutine
Haggis
Gumbo
Jerky
Empanada
Ceviche
Feijoada
Jollof rice
Injera
Tagine
Couscous
Biryani
Samosa
Tandoori chicken
Butter chicken
Pavlova
Vegemite
Fondue
Raclette
Schnitzel
Pretzel
Stroopwafel
Waffles
Smorgasbord
Lutefisk
Surstromming
Gazpacho
Churros
Baklava
Shawarma
Satay
Nasi goreng
Laksa
Adobo
Lechon
Bibimbap
Tempura
Okonomiyaki
Takoyaki
Mochi
Xiao long bao
Mapo tofu
Arepa
Pupusa
Ackee and saltfish
Jerk chicken
Bunny chow
Bobotie
Biltong
Kimbap
Rendang
Khachapuri
Pelmeni
Shakshuka
Mansaf
Dolma
Machboos
Kopi luwak
Cuy|Guinea pig
Haggis neeps and tatties`),
        P('Name a landlocked country', `Switzerland
Austria
Czech Republic|Czechia
Hungary
Mongolia
Nepal
Bolivia
Afghanistan
Ethiopia
Kazakhstan
Uganda
Zambia
Zimbabwe
Paraguay
Serbia
Slovakia
Luxembourg
Belarus
Mali
Niger
Chad
Botswana
Rwanda
Malawi
Laos
Bhutan
Armenia
Azerbaijan
Uzbekistan
Kyrgyzstan
Tajikistan
Turkmenistan
Moldova
Macedonia|North Macedonia
Kosovo
Lesotho
Eswatini|Swaziland
Burkina Faso
South Sudan
Central African Republic
Burundi
Andorra
Liechtenstein
San Marino
Vatican City|Vatican`),
        P('Name a country that drives on the left', `United Kingdom|UK|Britain|England
Japan
Australia
India
New Zealand
South Africa
Ireland
Thailand
Indonesia
Pakistan
Kenya
Jamaica
Singapore
Malaysia
Bangladesh
Sri Lanka
Hong Kong
Cyprus
Malta
Nepal
Bhutan
Tanzania
Uganda
Zimbabwe
Zambia
Botswana
Namibia
Mozambique
Fiji
Papua New Guinea
Trinidad and Tobago
Barbados
Guyana
Suriname
Bahamas
Brunei
Mauritius
Malawi
Lesotho
Eswatini
Timor-Leste
Macau
Antigua and Barbuda
Saint Lucia
Grenada
Dominica
Solomon Islands
Tonga
Samoa|Western Samoa
Seychelles`),
        P('Name an island country', `Japan
United Kingdom|UK|Britain
Ireland
Iceland
Australia
New Zealand
Cuba
Madagascar
Indonesia
Philippines
Jamaica
Sri Lanka
Cyprus
Malta
Singapore
Taiwan
Haiti
Dominican Republic
Fiji
Bahamas
Barbados
Maldives
Mauritius
Seychelles
Trinidad and Tobago
Papua New Guinea
Samoa
Tonga
Bahrain
Comoros
Cape Verde|Cabo Verde
Sao Tome and Principe
Brunei
Vanuatu
Solomon Islands
Palau
Nauru
Tuvalu
Kiribati
Marshall Islands
Micronesia
Saint Lucia
Grenada
Dominica
Antigua and Barbuda
Saint Kitts and Nevis
Saint Vincent and the Grenadines
Timor-Leste`),
      ],
    },
  ];

  // Most approachable packs first.
  const ORDER = ['countries', 'inorganic', 'organic', 'ocean', 'beach'];
  PACKS.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  const api = { PACKS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PACKS = api;
})(typeof window !== 'undefined' ? window : globalThis);
