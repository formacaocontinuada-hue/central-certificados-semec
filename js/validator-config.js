window.CENTRAL_VALIDATOR_CONFIG = Object.freeze({
  // Serviço separado de validação (lê uma cópia do registro, atualizada a cada 10 min).
  VALIDACAO_URL: 'https://script.google.com/macros/s/AKfycbwAhpgo_NCi3STke6WJ2BRgB3iUOFo4HrajGOiwUl2MxlJz6jxLn0gcjKeuWKLgrJyyFQ/exec',
  // Serviço antigo: só é usado se VALIDACAO_URL ficar vazio.
  WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbyG1Sz002nbqdS_oMeqRbrMg6VDkf0ZZGf4FwBY6y1wB8e4-troGaDQXwPJmZopIsbD/exec'
});
