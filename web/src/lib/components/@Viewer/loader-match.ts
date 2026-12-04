import {
  cardFaceQuad,
  cssMatrix,
  homography,
  homographyAt,
  type Quad,
} from './Scene/card-face';
import { cardLogoBox } from './Scene/textures';

var _corners = (rect: DOMRect): Quad => [
  [rect.left, rect.top],
  [rect.right, rect.top],
  [rect.right, rect.bottom],
  [rect.left, rect.bottom],
];

var _match = (loader: HTMLElement, logo: HTMLElement, stage: DOMRect) =>
  ((matrix) =>
    void (loader
      .querySelectorAll<HTMLElement>('.logo-loader, .caption')
      .forEach(
        (part) =>
          void ((rect) =>
            part.style.setProperty(
              '--match',
              cssMatrix(homographyAt(matrix, [rect.left, rect.top]))
            ))(part.getBoundingClientRect())
      ),
    (loader.dataset.match = '')))(
    homography(
      _corners(logo.getBoundingClientRect()),
      cardFaceQuad(stage, cardLogoBox()).map(({ 0: x, 1: y }) => [
        x + stage.left,
        y + stage.top,
      ]) as Quad
    )
  );

export var matchLoader = () =>
  ((loader, stage) =>
    ((logo) =>
      void (
        loader &&
        delete loader.dataset.match &&
        stage &&
        logo &&
        logo.offsetWidth > 0 &&
        _match(loader, logo, stage.getBoundingClientRect())
      ))(loader?.querySelector<HTMLElement>('.logo-loader')))(
    document.querySelector<HTMLElement>('.scene-loader'),
    document.querySelector('.viewer')
  );
