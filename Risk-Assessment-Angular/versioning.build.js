var fs = require('fs');
var path = require('path');
var replaceFile = require('replace-in-file');
var package = require('./package.json');
var angular = require('./angular.json');
var buildVersion = package.version;
var buildPath = '\\';
var defaultProject = angular.defaultProject;
var appendUrl = '?v=' + buildVersion;

const getNestedObject = (nestedObj, pathArr) => {
return pathArr.reduce((obj, key) =>
(obj && obj[key] !== 'undefined') ? obj[key] : undefined, nestedObj);
}

const relativePath = getNestedObject(angular, ['projects',defaultProject,'architect','build','options','outputPath']); // to identify relative build path when angular make build
if(relativePath) {
    buildPath += relativePath.replace(/[/]/g, '\\');
}

var indexPath = __dirname + buildPath +'dist'+'\\'+'risk-assessment/' + 'index.html';
console.log('index-path', indexPath);
console.log('Angular build path:', __dirname , buildPath+'dist'+'\\'+'risk-assessment');
console.log('Change by buildVersion:',buildVersion);
console.log('read files from: ', __dirname + buildPath);
fs.readdir(__dirname + buildPath + 'dist\\risk-assessment', (err, files) => {
    files.forEach(file => {
        if (file.match(/^(es2015-polyfills|main|polyfills|runtime|scripts|styles)+([a-z0-9.\-])*(js|css)$/g)) { // regex is identified by build files generated
            console.log('Current Filename:',file);
            const currentPath = file;
            const changePath = file + appendUrl;
            // indexPath = __dirname + buildPath +'dist'+'\\'+'risk-assessment/' + file;
            changeIndex(currentPath, changePath);
        }
    });
});

function changeIndex(currentfilename, changedfilename) {

const options = {
    files: indexPath,
    from: currentfilename,
    to: changedfilename,
    allowEmptyPaths: false,
};

try {
let changedFiles = replaceFile.sync(options);
console.log('changedFiles: ',changedFiles)
if (changedFiles == 0) {
console.log('File updated failed');
} else if (changedFiles[0].hasChanged === false) {
console.log('File already updated');
}
console.log('Changed Filename:',changedfilename);
}
catch (error) {
console.error('Error occurred:', error);
throw error;
}
}