// Ответ вместо внешнего скрипта в тесте Chrome. В сборку сайта не входит.
window.ymaps = {
  ready(callback) {
    callback();
  },
  async geocode() {
    return { geoObjects: { get: () => ({ getAddressLine: () => 'Сургут, проспект Ленина, 45' }) } };
  },
  Map: class {
    constructor(element) {
      this.container = { fitToViewport() {} };
      this.events = {
        add(name, handler) {
          element.onclick = () => handler({ get: () => [61.2508, 73.3947] });
        },
      };
      this.geoObjects = {
        removeAll() {
          element.replaceChildren();
        },
        add(pin) {
          element.append(pin.button);
        },
      };
    }
    setCenter() {}
    destroy() {}
  },
  Placemark: class {
    constructor(coords, content) {
      this.button = document.createElement('button');
      this.button.type = 'button';
      this.button.textContent = content.iconContent || 'Точка';
      this.events = { add: (name, handler) => (this.button.onclick = handler) };
    }
  },
};
