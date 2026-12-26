# Oslo simulator

Drive Oslo's trams through the real city, right in your browser. The track, stops, streets, hills and buildings follow the real Oslo, and the other trams run to the real timetable.

**▶ [Play it here](https://oslosimulator.martinhofseth.com/)**: nothing to install. Use a computer with a keyboard and an up-to-date browser such as Chrome or Edge.

![Choosing a tram on the start page](docs/pictures/menu.jpg)

## Getting started

1. **Pick what to drive.** Choose the SL18, SL95 or SL79 tram, the MX3000 metro train, or the fagleder's van, then its paint, such as the Christmas tram (Juletrikken), or three or six cars for the metro train. Press **Select**.
2. **Pick where to drive.** Choose **Free roam** to drive anywhere and set the points yourself, or a line and the stop to start from. The buttons at the top show the trams, the metro or both. You can also click a stop on the map. **Settings**, at the top of both pages, has the time of day, the weather and the graphics.
3. **Press the big blue button** at the bottom, and you're in the driver's seat.

![Choosing a line and where to start](docs/pictures/lines.jpg)

## Driving a tram

![The view from the SL18's cab](docs/pictures/cab.jpg)

| Key | What it does |
|---|---|
| **W** | Power: hold it to speed up. The first step is cruise control, which keeps the speed you have |
| **S** | Brake |
| **X** | Coast |
| **Space** | Emergency brake |
| **D** | Open and close the doors |
| **← →** | Choose which way the points ahead go |
| **B** | Bell (a horn on the metro train) |
| **C** | Change camera |
| **T** | Autopilot |
| **P** | Pause |
| **M** | Sound on or off |
| **Esc** | Back to the menu |

**How to score:**
- Stop at each stop with the doors by the platform, press **D**, and wait while people get on and off.
- Keep to the speed limits; the sign shows on your screen.
- Try to be on time. The top-right corner shows how early or late you are, and your points.

You can also click the buttons in the cab. **N** switches between steering the view with the mouse and a free cursor.

![Passengers boarding at Majorstuen](docs/pictures/boarding.jpg)

## Things to try

- **Free roam:** drive any track in town and choose your own way at every set of points. From Øraker, line 13 carries on through the tunnel to Jar and out to Bekkestua, as it used to.
- **Get out and walk:** stop, press **V** to leave the seat, and walk through the tram or out onto the street. **E** does whatever the hint on screen says.
- **The fagleder's van:** start at a depot, a tram stop or a metro station, and drive the streets with **W A S D**. It gets along the tracks too, under the bridges. Stop and press **E** to get out.
- **Ride a bike or a scooter:** walk up to one and press **E**.
- **Fast travel:** press **G** and pick a stop on the map.
- **Super boost:** hold **Shift**. With **S** as well, it's a super brake.
- **Leave the tracks:** press **J** and drive the tram like a car. Press **J** again over a track to put it back.
- **Night and snow:** pick them under **Settings** on the start page. Windows and street lamps light up after dark.
- **Big Dipper:** the record shop in Møllergata, by Stortorvet, can be visited on foot.

![Driving through town in the evening](docs/pictures/evening.jpg)

## Good to know

- **If your computer runs hot or the game stutters:** choose **Light** under **Graphics** in **Settings**, on the start page.
- **For every key:** press **Controls** in the top-right corner of the start page.
- **Real and invented:** the map, timetable and stops are real. The cars, the scooters and some of the fun, like super boost and explosions, are not.

## More

- [The full guide](docs/guide.md): every feature, every place that has been modelled, and how the game is built.
- [How the Oslo Metro was planned and laid](docs/metro-plan.md).

To run it on your own computer, you need [Node.js](https://nodejs.org/):

```bash
npm install
npm run dev
```

## Credits

Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). Terrain, houses and property lines © Kartverket (CC BY 4.0). Timetable from Entur (NLOD). Stop announcements made with the Piper voice `no_NO-nvcc-medium`, trained on data from the National Library of Norway (CC0).

The sound of the trams, the metro and the town is made from free recordings on [freesound.org](https://freesound.org/), cut into loops and evened out:

- [Ventilation on metro (SonicRhythm 016)](https://freesound.org/s/719466/) by alexarje, [tram curve scratching metal](https://freesound.org/s/565057/) by Garuda1982 and [Raitiovaunu, ajoa / low floor tram](https://freesound.org/s/254656/) by YleArkisto, all three [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [tramdoors_opening](https://freesound.org/s/499133/) and [tramdoors_closing_inside](https://freesound.org/s/499132/) by KrystofJakobe, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- In the public domain ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)), with thanks: [Int Subway train](https://freesound.org/s/60955/) and [Int subway station](https://freesound.org/s/60956/) by muvee69, [Metro, Oslo](https://freesound.org/s/752724/) by Synthmankris, [Tram_Oslo](https://freesound.org/s/541488/) by Lydmakeren, [Inne på trikk, grünerløkka](https://freesound.org/s/79120/) by elnitter, [tram inside atmo driving noise electric drive](https://freesound.org/s/613303/) by Garuda1982, [Tram passing by – Liège](https://freesound.org/s/861335/) by Valerie-Vivegnis, [Street ambience with passing tramline Oslo city center](https://freesound.org/s/586404/) by LarsErikErtzgaardRingen, [Tram passing through the switch](https://freesound.org/s/698204/) by alexdarek, [Train Air Brake 01](https://freesound.org/s/388568/) by totalcult, [Rain on street 3](https://freesound.org/s/470484/) by Biavone and [rain_on_car_roof_inside](https://freesound.org/s/679357/) by JohanHauskater.
