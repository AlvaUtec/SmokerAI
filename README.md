# SMOKERT: The air of Lima in six jars

An art and technology installation built as a WebAR experience. Point your phone at a jar and it reveals real, cited data about one of the pollutants in Lima's air. It runs in the browser, with no app to install.

**Live demo:** [Gallery](https://alvautec.github.io/SmokerAI/) · [AR mode](https://alvautec.github.io/SmokerAI/ar.html) (open it on a phone)

| | | | | | |
|:---:|:---:|:---:|:---:|:---:|:---:|
| ![Burnt wood](0_madera.png) | ![Air filter](1_filtro.png) | ![Dry leaves](2_hojas.png) | ![Corroded metal](3_metal.png) | ![Dry paint](4_pintura.png) | ![Sulfur](5_azufre.png) |
| CO | PM2.5 | O3 | NO2 | VOCs | SO2 |

## The idea

Each jar holds an everyday object that stands for a pollutant: burnt wood for carbon monoxide, an air filter for fine particulate matter, dry leaves for ozone, corroded metal for nitrogen oxides, dry paint for volatile organic compounds and pure sulfur for sulfur dioxide.

In Gallery mode every jar opens **"The city that doesn't notice"**: the same 3D model of a real Lima avenue, with cars and people walking by as the pollutant floats among them. The city never changes on purpose. Same place, same air, a different poison, and nobody reacts.

## How it was built

* **Image tracking** with MindAR and A-Frame on six printed labels, all compiled with a 5/5 detectability rating.
* **3D city in three.js**, generated from a street photo of Lima, with traffic, pedestrians and volumetric pollutant clouds that react when you tap them.
* **Data cards** with animated counters and small visualizations for each figure. Every number and source is documented in [DATOS.md](DATOS.md).
* **Performance first:** the full city stays out of AR mode so tracking runs smoothly on mid range phones.
* **Built for an exhibition:** all libraries and fonts are self hosted, so it works without depending on external CDNs.

## Run it locally

```bash
npm install
npm run serve   # http://localhost:4173
```
